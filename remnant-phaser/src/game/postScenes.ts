// How each post of Remnant's Rest is asked for: a short scene by the one who needs it, played the first time the player
// goes there. Chapter I ends by bringing Hearthward's people to the Rest; Azriel asks for a second watchman on the wall
// (the Watch), and Mara keeps a board of what each day needs (the Day). `askAt` is the way to any post that is still
// asking, from the home screen or a menu: it takes the player to it, plays its scene (SCENES) and starts the mode.
// Every scene can be held to skip (skipScene.ts), and none stands between a player and an open post: saying no, or never
// going, leaves it open. For the field and the Wilderness someone comes to him first, on the road (`tickMessenger`).
// Installed by the World; the shared code's hooks do nothing without it.
import type Phaser from 'phaser';
import { ROOMS, TILE } from '../shared';
import { G } from '../classic/shim/ctx';
import { sfx } from '../classic/shim/audio';
import { storyHost } from '../../../remnant/src/game/story';
import { restHost, restTier } from '../../../remnant/src/game/settlement';
import { REST_ID, REST_BOARD_X } from '../../../remnant/src/game/restRoom';
import { cinema } from '../../../remnant/src/game/cinema';
import { sceneSkip } from '../../../remnant/src/game/sceneSkip';
import { boardHost, openBoard } from '../../../remnant/src/ui/settlement';
import { h } from '../../../remnant/src/ui/dom';
import { ic } from '../../../remnant/src/ui/kit';
import { int } from '../../../remnant/src/core/fmt';
import type { GuidePoint } from '../../../remnant/src/game/guide';
import { settings } from '../classic/shim/settings';
import { Npc } from '../../../remnant/src/game/props';
import { modeHost } from '../../../remnant/src/game/chapters';
import { altarHost } from '../../../remnant/src/ui/altar';
import { showMode } from '../../../remnant/src/ui/modes';
import { openMenu } from '../../../remnant/src/ui/menus';
import { postOpen, postState, met, allPosts, hint, nextShut, POST_OF, PLACES, RING, type PostId } from './posts';
import { settleDay, progress, MARKS } from './day';
import { AZRIEL_X, POST_X, restY, restSigns, fieldOf } from './restPosts';
import { AskMark, PostStand, Settler, SETTLER_X } from './restArt';
import { isWild, wildsCard } from './wilderness/run';
import { hintHost } from './guideHint';
import type { World } from '../scenes/World';

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const mark = (w: World, id: PostId, how: 'seen' | 'told' = 'seen') => { const p = w.save.posts!; (p[how] ??= {})[id] = 1; w.persist(); };
/** Open, and its scene still to be played: never in a replay, New Game+, a check with every post open, or without the
 * story. (A journey begun before the posts has them open from the first: there the scene waits for the post's own mark.) */
export const waits = (w: World, id: PostId) => w.classic.storyEnabled && !allPosts && !w.save.ng && w.save.replay === undefined && !w.save.posts?.seen[id] && (w.save.posts?.had ? met : postOpen)(w.save, id);
/** The scene still has its stage: the Rest, and this visit to it. */
const here = (w: World, room = w.room) => () => w.scene.isActive() && w.room === room && room.id === REST_ID;

/** The light goes (1) or comes back (0) over `sec`; a cut with Reduce motion, or when the scene is skipped. */
export function nightfall(w: World, to: number, sec: number) {
  w.tweens.killTweensOf(w);
  if (sec <= 0 || calm() || sceneSkip.on) { w.night = to; return; }
  w.tweens.add({ targets: w, night: to, duration: sec * 1000, ease: 'Sine.easeInOut' });
}

// ---------------------------------------------------------------- Chapter I's end: the Rest

const said = (w: World, k: string) => { const m = (w.save.posts!.shown ??= {}); if (m[k]) return false; m[k] = 1; return true; };
/** One line each in Hearthward, after the first Echo and before anyone has seen the valley. */
const ASIDE: Record<string, string> = {
  mara: 'There is a valley past the ash the road does not show. I have written it down in case we live.',
  azriel: 'If we ever sleep under open sky again, someone will have to stay awake for it.',
};
function aside(w: World, who: string) {
  const s = w.save, f = s.flags;
  if (!ASIDE[who] || !f.has_echo || allPosts || s.ng || s.replay !== undefined || s.visited.includes(REST_ID) || w.room.id !== 'sanctuary') return null;
  if (who === 'mara' && (!f.met_mara || s.keyItems.includes('ledger'))) return null;
  return said(w, `aside_${who}`) ? ASIDE[who] : null;
}

/** Scene A: he walks in among them while the camera goes ahead to the well and comes back. */
async function arrival(w: World) {
  const st = w.classic.story, alive = here(w), y = restY(20) - 60, grown = restTier() > 0;
  st.cine(true);
  await cinema.run(async (c) => {
    await c.hold(0.6);
    void st.walkPlayer(23 * TILE, 96);
    await c.pan(38 * TILE, y, calm() ? 0 : 3);
    await c.title('Remnant\'s Rest', 'The valley past the ash', 2.4);
    await c.pan(25.5 * TILE, y, calm() ? 0 : 1.4);
    if (!c.ok()) return;
    await st.say([
      { who: 'narrator', text: grown ? 'Roofs where the map had only a margin, and a fire someone has kept in.' : 'A few people, a few tents, and a fire someone has kept in.' },
      { who: 'mara', text: 'You found it. I had it in the margin. I will have to write it properly now.' },
      { who: 'tobiah', text: grown ? 'It was not much of a town. We had time.' : 'It is not much of a town.' },
      { who: 'mara', text: 'It is a town if people come home to it. That is the only part of it you have to do, Elior.' },
    ]);
  }, alive);
  if (!alive()) return;
  st.cine(false);
  w.toast('Speak with Azriel at the gate.');
}

// ---------------------------------------------------------------- the wall

/** What stands out in the dark beyond it: pairs of eyes opening along the hills, over the darkness (depth 18). */
function eyes(w: World) {
  const out: Phaser.GameObjects.Rectangle[] = [], n = settings.quality === 'low' ? 6 : 13;
  for (let i = 0; i < n; i++) {
    const x = 8 + ((i * 97) % 250), y = restY(0) - 86 - ((i * 53) % 34), far = i % 3 === 0;
    for (const dx of [0, far ? 3 : 4]) {
      const e = w.add.rectangle(x + dx, y, far ? 1 : 2, far ? 1 : 2, far ? 0xc8482a : 0xff7a3a).setDepth(18.5).setAlpha(0);
      w.tweens.add({ targets: e, alpha: 0.95, duration: calm() ? 1 : 260, delay: calm() ? 0 : 500 + i * 190 });
      out.push(e);
    }
  }
  return () => { for (const e of out) { w.tweens.killTweensOf(e); e.destroy(); } };
}

/** Scene B: night falls and Azriel says what he has been doing alone. True to go up; no, and it goes on being asked. */
async function wall(w: World) {
  const st = w.classic.story, alive = here(w), again = !!w.save.posts!.told?.wall, offer = [{ label: 'Keep the first watch' }, { label: 'Not tonight' }];
  const az = st.npc('azriel');
  st.cine(true);
  if (az) {
    const side = Math.sign(w.player.x - az.x) || -1;
    if (Math.abs(w.player.x - az.x) > 40) await st.walkPlayer(az.x + side * 30, 110);
    az.face = side; w.player.face = -side as 1 | -1;
  }
  nightfall(w, 1, 1.2);
  let go: number;
  if (again) go = await st.say([{ who: 'azriel', text: 'What comes out of the dark comes to this wall first. Every night. It does not get tired.', choices: offer }]);
  else {
    sfx('stormGust', { vol: 0.35 });
    const ask = await st.say([
      { who: 'azriel', text: 'They can sleep because they think I do not. I am one man.' },
      { who: 'azriel', text: 'What comes out of the dark comes to this wall first. Every night. It does not get tired.', choices: [{ label: 'Then I will stand with you.' }, { label: 'What do I need to do?' }] },
    ]);
    if (ask === 1) await st.say([{ who: 'azriel', text: 'Stand. Strike what climbs. Stay until morning.' }]);
    let shut = () => {};
    await cinema.run(async (c) => {
      shut = eyes(w);
      sfx('huskGroan', { vol: 0.3, pan: -0.7 });
      await c.pan(8.5 * TILE, restY(0) - 150, calm() ? 0 : 2);
      sfx('bell', { vol: 0.8 });
      G.ui.caption('“I have set watchmen upon thy walls, O Jerusalem, which shall never hold their peace day nor night”', 'Isaiah 62:6 (KJV)');
      await c.hold(5.6);
      G.ui.caption(null);
    }, alive);
    G.ui.caption(null);
    shut();
    if (!alive()) return false;
    mark(w, 'wall', 'told');
    go = await st.say([
      { who: 'azriel', text: 'When you cannot stand any longer, you will be relieved. That is not failing. That is how a watch is kept.', choices: offer },
    ]);
  }
  if (!alive()) return false;
  if (go === 0) return true;
  nightfall(w, 0, 1.2);
  st.cine(false);
  return false;
}

/** The first morning after: the light comes back over the tents. */
async function morning(w: World) {
  const st = w.classic.story, alive = here(w);
  said(w, 'morning'); w.persist();
  w.night = 1;
  st.cine(true);
  await cinema.run(async (c) => {
    await c.hold(0.7);
    nightfall(w, 0, 2.4);
    sfx('bell', { vol: 0.4, pitch: 1.2 });
    await c.pan(15 * TILE, restY(15) - 60, calm() ? 0 : 1.6);
    await c.hold(0.5);
    if (c.ok()) await st.say([{ who: 'azriel', text: 'Morning. Count them. All here.' }]);
  }, alive);
  if (!alive()) return;
  w.night = 0;
  st.cine(false);
  if (waits(w, 'board')) w.toast('Mara has something to show you at the board.');
}

// ---------------------------------------------------------------- Mara's board

/** Scene C: two lines and a verse, and then the board itself. */
async function board(w: World): Promise<true> {
  mark(w, 'board');
  await w.classic.story.say([
    { who: 'mara', text: 'I write down what each day needs. Bread, wood, one less thing in the dark.' },
    { who: 'mara', text: 'Do one and I strike it out. Do none and it will still be here tomorrow.' },
    { who: 'narrator', text: '“They are new every morning: great is thy faithfulness.” Lamentations 3:23 (KJV)' },
  ]);
  return true;
}
/** Today's calls at the head of the board, as the home screen lists them. */
function today(w: World) {
  const s = w.save;
  if (!postOpen(s, 'board')) return null;
  if (settleDay(s).length) w.persist();
  const d = s.day;
  if (!d) return null;
  const done = d.calls.filter((c) => c.paid).length;
  return h('div', { class: 'today', 'data-k': 'board_today' }, h('h3', null, `Today, ${done} of ${d.calls.length} done`),
    ...d.calls.map((c) => h('div', { class: 'slotrow', 'data-k': `board_${c.tally}` }, h('div', null, h('span', { class: 'nm' }, c.text), h('span', { class: 'sub' }, `${c.goal > 1 && !c.paid ? `${int(progress(s, c))} of ${int(c.goal)}. ` : ''}${MARKS.call} marks${!c.paid && c.mins ? `, about ${c.mins} min` : ''}.`)), c.paid ? h('span', { class: 'r gold' }, ic('check', 'in'), 'Done') : null)),
    h('p', { class: 'dim' }, `Day ${d.streak} in a row. One missed day a week is forgiven.`));
}

// ---------------------------------------------------------------- the field, the ring and the way through

type Talk = NonNullable<Awaited<ReturnType<World['classic']['story']['say']>>>;
/** A verse held over the picture, then gone. */
async function verse(c: { hold(s: number): Promise<unknown> }, text: string, ref: string, sec = 5.2) { G.ui.caption(`“${text}”`, `${ref} (KJV)`); await c.hold(sec); G.ui.caption(null); }
/** He walks up to someone and they turn to each other. */
async function meet(w: World, n: { x: number; face: number; walkTo?: number | null } | null | undefined, gap = 30) {
  if (!n) return;
  const side = Math.sign(w.player.x - n.x) || -1;
  if (Math.abs(w.player.x - n.x) > gap + 10) await w.classic.story.walkPlayer(n.x + side * gap, 110);
  n.face = side; w.player.face = -side as 1 | -1;
}
const NO = 'Not yet';
/** Where a scene looks: held sideways, low enough that those who speak stand clear of their words. */
const sight = (w: World, tile: number, up: number) => restY(tile) - (w.cameras.main.height > w.cameras.main.width ? up : 34);

/** Torches coming down the far slope in twos and threes, over the darkness: people. Behind them, thick and low and red,
 * what follows them. All of it stands on the bare hill above the wall, across whatever width the screen shows. */
function torches(w: World) {
  const out: Phaser.GameObjects.Image[] = [], low = settings.quality === 'low', wide = w.cameras.main.worldView.width || 400, g = restY(0);
  const put = (x: number, y: number, tint: number, scale: number, alpha: number, delay: number, walk: number) => {
    const t = w.add.image(x, y, 'glow').setTint(tint).setBlendMode('ADD').setScale(scale).setDepth(18.5).setAlpha(calm() ? alpha : 0);
    if (!calm()) {
      w.tweens.add({ targets: t, alpha, duration: 700, delay });
      w.tweens.add({ targets: t, x: x - walk, y: y + walk * 0.1, duration: 14000 });
      if (!settings.reduceFlashes) w.tweens.add({ targets: t, scale: scale * 1.18, duration: 260 + (delay % 7) * 40, delay, yoyo: true, repeat: -1 });
    }
    out.push(t);
  };
  for (let i = 0, n = low || wide < 260 ? 8 : 15; i < n; i++) {
    // Nearer is lower, larger and further toward the gate; each family keeps together, with dark between.
    const u = (Math.floor(i / 3) + 0.22 * (i % 3)) / (n / 3), x = wide * (0.66 - 0.56 * u) + ((i * 37) % 11) - 5, y = g - 92 + 17 * u + 3 * Math.sin(u * 8) + ((i * 53) % 7), near = 0.6 + 0.5 * u;
    put(x, y, 0xff9a4a, 0.15 * near, 0.7, 200 + i * 110, 10 + 12 * u);
    put(x, y, 0xfff0c0, 0.05 * near, 1, 200 + i * 110, 10 + 12 * u);
  }
  for (let i = 0, n = low || wide < 260 ? 12 : 26; i < n; i++) put(wide * (0.7 + 0.3 * ((i * 29) % n) / n) + ((i * 7) % 5), g - 92 + ((i * i * 5) % 17), 0xff3020, 0.05 + (i % 3) * 0.012, 0.75, 1900 + i * 45, 9);
  return () => { for (const t of out) { w.tweens.killTweensOf(t); t.destroy(); } };
}

const TOBIAH = ['Elior. The gate at Shinar fell and people ran. Families. They are on the plain now, making for us.', 'So is everything that was chasing them.'];
const MARA = ['I have more names written than people here.', 'The others set out. I need to know where the road stopped being a road.'];

/** The field outside the gate: who is out there, and what is behind them. */
async function field(w: World) {
  const st = w.classic.story, alive = here(w), again = said1(w, 'field_told'), offer = [{ label: 'Go out to the field' }, { label: NO }];
  const az = st.npc('azriel'), to = st.npc('tobiah');
  st.cine(true);
  if (az) az.walkTo = 8.6 * TILE;
  if (w.player.x > 6.4 * TILE) await st.walkPlayer(5 * TILE, 110);
  if (to) to.face = -1;
  nightfall(w, 0.8, 1.2);
  let go: number;
  if (again) go = await st.say([{ who: 'tobiah', text: 'They are still coming in. And so is what follows them.', choices: offer }]);
  else {
    if (!w.save.posts!.told?.field) await st.say(TOBIAH.map((text) => ({ who: 'tobiah' as const, text })));
    let out = () => {};
    await cinema.run(async (c) => {
      out = torches(w); w.player.face = -1;
      const drum = (vol: number) => sfx('bossStomp', { vol, pitch: 0.55, pan: -0.6 });
      drum(0.3); w.time.delayedCall(700, () => drum(0.24)); w.time.delayedCall(1400, () => drum(0.34));
      await c.pan(3 * TILE, restY(0) - 84, calm() ? 0 : 1.4);
      await c.hold(1.4);
      if (!c.ok()) return;
      await st.say([
        { who: 'azriel', text: 'The wall will hold. They are not behind the wall.' },
        { who: 'tobiah', text: 'How many are out there?' },
        { who: 'azriel', text: 'Do not count them. Count ours.' },
      ]);
      await verse(c, 'Multitudes, multitudes in the valley of decision: for the day of the LORD is near in the valley of decision.', 'Joel 3:14');
    }, alive);
    G.ui.caption(null);
    out();
    if (!alive()) return false;
    note(w, 'field_told'); mark(w, 'field', 'told');
    go = await st.say([{ who: 'azriel', text: 'Go out as far as they need you to. Then come back.', choices: offer }]);
  }
  return ends(w, alive, go);
}

/** The ring of stones: what it was for. */
async function proving(w: World) {
  const st = w.classic.story, alive = here(w), again = said1(w, 'proving_told'), offer = [{ label: 'Stand in the ring' }, { label: NO }];
  st.cine(true);
  await meet(w, st.npc('azriel'), 34);
  let go: number;
  if (again) go = await st.say([{ who: 'azriel', text: 'Nothing in the ring can take you from us. Everything on the road can. Learn it here.', choices: offer }]);
  else {
    await st.say([{ who: 'azriel', text: 'The old watch stood here until they could not stand. Then they stood a little longer.', choices: [{ label: 'Why?' }, { label: 'What is it for?' }] }]);
    await st.say([{ who: 'azriel', text: 'So that the first time was not the time it mattered.' }]);
    await cinema.run(async (c) => {
      sfx('bell', { vol: 0.5, pitch: 0.8 });
      void c.pan(POST_X.proving! * TILE, sight(w, 66, 74), calm() ? 0 : 1.2);
      await verse(c, 'For thou, O God, hast proved us: thou hast tried us, as silver is tried.', 'Psalm 66:10', 4.6);
    }, alive);
    G.ui.caption(null);
    if (!alive()) return false;
    note(w, 'proving_told');
    go = await st.say([{ who: 'azriel', text: 'Nothing in the ring can take you from us. Everything on the road can. Learn it here.', choices: offer }]);
  }
  return ends(w, alive, go);
}

/** The Rest's east end, where the road stops being one. */
async function wilds(w: World) {
  const st = w.classic.story, alive = here(w), again = said1(w, 'wilds_told'), offer = [{ label: 'I will find it' }, { label: NO }], freed = !!w.save.flags.captives_freed;
  st.cine(true);
  if (freed && !again) {
    // Talia comes across the gardens to say the one thing she knows about it.
    const ta = st.npc('talia') ?? w.classic.add(new Npc('talia', 112 * TILE, restY(112), 1)) as Npc;
    if (Math.abs(ta.x - w.player.x) > 7 * TILE) { ta.x = 112 * TILE; ta.y = restY(112); }
    ta.walkTo = 116.4 * TILE;
  }
  await meet(w, st.npc('mara'));
  let go: number;
  if (again) go = await st.say([{ who: 'mara', text: 'Find a way through. It does not have to be the same way. It has to be one.', choices: offer }]);
  else {
    if (!w.save.posts!.told?.wilds) await st.say(MARA.map((text) => ({ who: 'mara' as const, text })));
    await cinema.run(async (c) => {
      sfx('stormGust', { vol: 0.3, pan: 0.6 });
      await c.pan(125 * TILE, sight(w, 121, 92), calm() ? 0 : 1.6);
      if (!c.ok()) return;
      await st.say([{ who: 'mara', text: 'No one has crossed it twice the same way. The wells move, or we do.' }, ...(freed ? [{ who: 'talia' as const, text: 'We crossed it at night and followed the one in front. I never saw who was in front.' }] : [])]);
      await verse(c, 'I will even make a way in the wilderness, and rivers in the desert.', 'Isaiah 43:19', 4.6);
    }, alive);
    G.ui.caption(null);
    if (!alive()) return false;
    note(w, 'wilds_told'); mark(w, 'wilds', 'told');
    go = await st.say([{ who: 'mara', text: 'Find a way through. It does not have to be the same way. It has to be one.', choices: offer }]);
  }
  const yes = await ends(w, alive, go);
  // The run's card is opened here, not a scene left behind: the bars go, and he comes back to this spot.
  if (yes) { st.cine(false); w.save.spawn = 'wilds'; }
  return yes;
}
/** What a scene's last answer comes to: on into the mode, or the light and the player's hands given back. */
function ends(w: World, alive: () => boolean, go: Talk | number) {
  if (!alive()) return false;
  if (go === 0) return true;
  nightfall(w, 0, 1.2);
  w.classic.story.cine(false);
  return false;
}
const note = (w: World, k: string) => { (w.save.posts!.shown ??= {})[k] = 1; };
const said1 = (w: World, k: string) => !!w.save.posts!.shown?.[k];

/** The ring's other trials, each with a line and a verse the first time, wherever it is begun from. */
const ONCE: Partial<Record<PostId, [who: 'azriel' | 'mara', text: string, verse: string]>> = {
  daily: ['mara', 'One trial a day, the same for everyone who comes. I keep the names.', '“It is of the LORD\'S mercies that we are not consumed, because his compassions fail not.” Lamentations 3:22 (KJV)'],
  rush: ['mara', 'The freed scribes wrote down every crown you have faced. Read it, and run.', '“Write the vision, and make it plain upon tables, that he may run that readeth it.” Habakkuk 2:2 (KJV)'],
  gauntlet: ['azriel', 'They will not come one at a time for ever.', '“The LORD shall fight for you, and ye shall hold your peace.” Exodus 14:14 (KJV)'],
  extreme: ['azriel', 'I have never asked anyone to do this one. I am not asking now.', '“I have chosen thee in the furnace of affliction.” Isaiah 48:10 (KJV)'],
};
async function once(w: World, id: PostId) {
  const [who, text, v] = ONCE[id]!;
  await w.classic.story.say([{ who, text }, { who: 'narrator', text: v }]);
  return w.scene.isActive();
}

// ---------------------------------------------------------------- the way to a post that is asking

/** Each post's scene: true to start its mode. */
const SCENES: Partial<Record<PostId, (w: World) => Promise<boolean>>> = { wall, board, field, proving, wilds };
/** Who asks for each. The ring's other trials are asked for by nobody: they have a line, and no journey to it. */
const WHO: Partial<Record<PostId, 'azriel' | 'tobiah' | 'mara'>> = { wall: 'azriel', board: 'mara', field: 'tobiah', proving: 'azriel', wilds: 'mara' };
const NAMES = { azriel: 'Azriel', tobiah: 'Tobiah', mara: 'Mara' };
/** Where each of them waits, at the post they ask for. */
const AT: Partial<Record<PostId, number>> = { field: 6.9, proving: 67.8, wilds: 121 };
/** Where the Trial and the Wilderness are played: nobody comes to those, and no way back is kept from them. */
const run = (w: World) => w.room.id === 'trial_arena' || isWild(w.room.id);

/** Someone stands where they are asking: the one just gone to, or else whoever has nothing nearer to ask. */
function stand(w: World, called?: PostId) {
  if (w.room.id !== REST_ID) return;
  const st = w.classic.story;
  for (const id of ['field', 'proving', 'wilds'] as const) {
    if (!waits(w, id)) continue;
    // Azriel asks for the wall first, and Mara for the board.
    if (id !== called && (called ? WHO[called] === WHO[id] : (id === 'proving' && waits(w, 'wall')) || (id === 'wilds' && waits(w, 'board')))) continue;
    const n = st.npc(WHO[id]!), x = AT[id]!;
    if (n) { n.x = x * TILE; n.y = restY(x); n.baseFace = n.face = id === 'proving' ? -1 : -1; }
  }
}

/** Go to a post that is still asking: to the Rest and its own spot there, its scene, then `start`. */
export async function askAt(w: World, id: PostId, start: () => void) {
  if (!waits(w, id)) { start(); return; }
  if (ONCE[id]) { mark(w, id); if (await once(w, id)) start(); return; }
  const scene = SCENES[id]!, away = w.room.id !== REST_ID;
  // Whoever asks may be at another post of theirs: then it is a walk behind the fade, not one across the whole Rest.
  const n = w.classic.story.npc(WHO[id]!), far = !!n && Math.abs(n.x / TILE - POST_X[id]!) > 8;
  if (away || far || Math.abs(w.player.x / TILE - POST_X[id]!) > 18) {
    const no = away && held(w);
    if (no) { w.toast(no); return; }
    // Where the road was left, to be gone back to.
    if (away && !run(w)) w.save.posts!.back = { room: w.save.room, spawn: w.save.spawn };
    await walkOut(w, REST_ID, id);
    stand(w, id);
    await G.ui.fade(0, 0.35);
    if (arriving) await arriving;
  }
  let go = false;
  try { go = await scene(w); } finally {
    // A scene that lost its stage leaves nobody standing in its dark with the bars down.
    if (!go && w.scene.isActive() && G.inCutscene) { G.ui.caption(null); nightfall(w, 0, 0); w.classic.story.cine(false); }
  }
  if (!go || !w.scene.isActive()) return;
  mark(w, id);
  // The Watch and the Horde fade in under the scene's own dark; what begins here begins with his hands free.
  if (id === 'proving' || id === 'wilds') w.classic.story.cine(false);
  start();
}
/** What keeps him where he is, in words, or null: nobody is called out of a fight, a run or a scene. */
function held(w: World) {
  const W = w.classic;
  if (G.inCutscene || w.transitioning || w.player.dead) return 'Not now.';
  if (W.bossActive || w.gateClosed || W.rallyT >= 0) return 'After this fight.';
  return W.story.ch3.rounds.active || isWild(w.room.id) ? 'After this run.' : null;
}
/** To another room behind the fade, with no door taken on the way. */
async function walkOut(w: World, room: string, spawn: string) {
  w.transitioning = true;
  try { await G.ui.fade(1, 0.35); w.loadRoom(room, spawn); } finally { w.transitioning = false; }
}
/** The scene the Rest opened with, while it plays. */
let arriving: Promise<void> | null = null;
/** True from the moment he walks in on one, before its first word too: a mode asked for on the home screen waits for it. */
export const sceneNow = { coming: false };

/** Who is asking for the hero, or null: the posts of the Rest in the order they opened. */
const asking = (w: World) => (['wall', 'board', 'field', 'proving', 'wilds'] as const).find((id) => waits(w, id)) ?? null;

// ---------------------------------------------------------------- the one who comes to him

/** Someone from the Rest, walking up on the road to ask: who, for what, and how long since the room was entered. */
let caller: { n: Caller; id: 'field' | 'wilds'; t: number; off: boolean } | null = null;
let quiet = 0, since = 0;
const LINES = { field: TOBIAH, wilds: MARA }, NEAR = 200;
const asked = (w: World) => (['field', 'wilds'] as const).find((id) => waits(w, id) && !w.save.posts!.told?.[id]) ?? null;
const foeNear = (w: World) => w.classic.ents.some((e) => e.isFoe && !e.remove && !e.dying && Math.abs(e.x - w.player.x) < NEAR && Math.abs(e.y - w.player.feet) < NEAR);
/** Someone on the road: out of the dusk as he comes, and into it again as he goes, never there of a sudden. */
class Caller extends Npc {
  private seen = 0;
  leaving = false;
  update(dt: number) {
    super.update(dt);
    this.seen = Math.max(0, Math.min(1, this.seen + (this.leaving && this.walkTo !== null && Math.abs(this.walkTo - this.x) < 40 ? -dt * 1.8 : dt * 1.4)));
  }
  draw(c: Parameters<Npc['draw']>[0]) { if (this.seen <= 0) return; c.globalAlpha = this.seen; super.draw(c); }
}
/** Level ground from him out to one side, in px, to `most` tiles. */
function clear(w: World, dir: number, most: number) {
  const row = Math.round(w.player.feet / TILE), c0 = Math.floor(w.player.x / TILE), g = w.classic;
  let k = 0;
  while (k < most && g.solidAt((c0 + dir * (k + 1)) * TILE + 8, row * TILE + 4) && !g.solidAt((c0 + dir * (k + 1)) * TILE + 8, row * TILE - 8) && !g.solidAt((c0 + dir * (k + 1)) * TILE + 8, row * TILE - 24)) k++;
  return k * TILE;
}

/** The lines, and the two answers: come now, or when he can. Either way they have asked, and do not come again. */
async function deliver(w: World, id: 'field' | 'wilds') {
  const st = w.classic.story, who = WHO[id]!, room = w.room, text = LINES[id];
  st.cine(true);
  const go = await st.say([{ who, text: text[0] }, { who, text: text[1], choices: [{ label: 'Come now' }, { label: 'I will come when I can' }] }]);
  if (!w.scene.isActive() || w.room !== room) return;
  mark(w, id, 'told');
  st.cine(false);
  if (go === 0) await askAt(w, id, startOf(w, id));
  else w.toast(`${NAMES[who]} waits at the Rest. Travel there from any altar.`);
}
const startOf = (w: World, id: PostId) => () => { if (id === 'field') w.enterHorde('field'); else if (id === 'wall') w.enterWatch('wall'); else if (id === 'wilds') wildsCard(w); else if (id === 'proving') w.ring(); };

/** Each frame of play (World.update): once he has stood in a room with an altar a moment and nothing threatens. */
export function tickMessenger(w: World, dt: number) {
  if (caller) {
    const c = caller, n = c.n, gap = Math.abs(n.x - w.player.x);
    c.t += dt;
    if (c.off) { if (n.walkTo === null || c.t > 5) { n.remove = true; caller = null; } return; }
    if (G.inCutscene) return;
    if (gap > 34) { n.walkTo = w.player.x + Math.sign(n.x - w.player.x) * 26; if (c.t > 14) { n.remove = true; caller = null; since = 99; } return; }
    if (!w.canUseKit || !w.player.onGround || foeNear(w)) { n.walkTo = null; return; }
    n.walkTo = null; n.face = Math.sign(w.player.x - n.x) || 1; w.player.face = -n.face as 1 | -1;
    c.off = true; c.t = -1e6;
    void deliver(w, c.id).then(() => { if (caller !== c) return; c.t = 0; n.leaving = true; n.walkTo = n.x + (Math.sign(n.x - w.player.x) || 1) * Math.max(3 * TILE, clear(w, Math.sign(n.x - w.player.x) || 1, 17)); });
    return;
  }
  if (since > 25 || G.inCutscene || w.transitioning) return;
  since += dt;
  const id = asked(w);
  if (!id || w.room.id === REST_ID || run(w) || w.save.replay !== undefined || !w.room.ents.some((e) => e.t === 'altar') || w.room.ents.some((e) => e.t === 'boss' && !w.save.defeated?.includes(e.k))) return;
  quiet = w.canUseKit && w.player.onGround && !G.world.bossActive && !foeNear(w) ? quiet + dt : 0;
  if (quiet < 1.2 || w.classic.story.npc(WHO[id]!)) return;
  const l = clear(w, -1, 17), r = clear(w, 1, 17), dir = r > l ? 1 : -1, far = Math.max(l, r);
  if (far < 5 * TILE) { since = 99; return; }
  const n = new Caller(WHO[id]!, w.player.x + dir * far, Math.round(w.player.feet / TILE) * TILE, -dir);
  w.classic.add(n);
  caller = { n, id, t: 0, off: false };
}

// ---------------------------------------------------------------- what the Rest does when he walks in

/** A line each, once, as what has been won there is counted: said when they are next spoken to. */
const FIELD_BACK = { in: 'They are inside. One of them asked your name and I told her.', out: 'Some of them came another way. Not all. We go again.' };
const LINES_ONCE: [k: string, who: 'azriel' | 'tobiah' | 'mara', when: (w: World) => boolean, text: string][] = [
  ['had_wall', 'azriel', (w) => !!w.save.posts!.had && !w.save.posts!.told?.wall && !!w.save.flags.ending_done, 'The wall has been yours a while. I only never said so.'],
  ['wall30', 'azriel', (w) => restSigns(w.save).wall >= 2, 'The children have stopped asking if the wall will hold.'],
  ['asc1', 'azriel', (w) => restSigns(w.save).lamps >= 1, 'I lit a lamp for the watch you finished. It stays lit.'],
  ['asc12', 'azriel', (w) => restSigns(w.save).lamps >= 12, 'Twelve lamps on the wall. I counted them twice. Tobiah counted them nine times.'],
  ['round20', 'azriel', (w) => restSigns(w.save).ring >= 2, 'You stood where I sat down.'],
  ['sally', 'tobiah', (w) => Number(fieldOf(w.save).sallies) > 0, 'All through the gate. I counted. Then I counted them eating.'],
  ['caravan3', 'tobiah', (w) => restSigns(w.save).camp >= 2, 'We are out of tents. I have never been so glad to be out of something.'],
  ['gate1', 'mara', (w) => restSigns(w.save).roses >= 1, 'One more name with a face to it. I wrote it twice to be sure.'],
];
const line = (w: World, who: string) => (allPosts || w.save.replay !== undefined ? undefined : LINES_ONCE.find(([k, by, when]) => by === who && !said1(w, `line_${k}`) && when(w)));

/** What each sign counts, where it stands, and what is said of it when it has grown. */
const SIGNS: [k: string, x: number, lift: number, count: (s: ReturnType<typeof restSigns>) => number, text: string][] = [
  ['wall', 9, 60, (s) => s.wall, 'The wall stands higher than it did.'], ['lamps', 9, 70, (s) => s.lamps, 'One more lamp burns on the wall.'],
  ['poles', 7, 92, (s) => s.poles.reduce((a, p) => a + p.n, 0), 'A new pennant flies over the field gate.'], ['camp', 59, 56, (s) => s.camp, 'New tents stand in the Rest.'],
  ['ring', 65.5, 60, (s) => s.ring, 'Another stone is lit in the ring.'], ['roses', 119, 60, (s) => s.roses, '“the desert shall rejoice, and blossom as the rose.” Isaiah 35:1 (KJV)'],
  ['streak', 34, 60, (s) => +s.streak, 'Mara has hung a lamp over the board.'],
];
/** The newest thing that has changed since he was last here gets a look and a soft bell; one a visit. */
async function look(w: World) {
  const p = w.save.posts!, shown = (p.shown ??= {}), now = restSigns(w.save), alive = here(w);
  const fresh = SIGNS.filter(([k, , , count]) => count(now) > (shown[`sign_${k}`] ?? 0)), first = fresh[0];
  if (!first) return;
  // A journey that comes to all this at once is shown one of them, and finds the rest by walking.
  if (fresh.length > 3) for (const [k, , , count] of fresh) shown[`sign_${k}`] = count(now);
  await new Promise((r) => w.time.delayedCall(1300, r));
  if (!alive() || !w.canUseKit) return;
  const [k, x, lift, count, text] = first;
  shown[`sign_${k}`] = count(now); w.persist();
  // Standing at a post he is about to press it, and the look would swallow the press: then he is only told.
  if (!calm() && !w.classic.updateInteract()) await cinema.run(async (c) => { await c.pan(x * TILE, restY(x) - lift, 0.8); sfx('bell', { vol: 0.35, pitch: 1.25 }); G.ui.caption(text); await c.hold(1.8); }, alive).finally(() => G.ui.caption(null));
  else { sfx('bell', { vol: 0.35, pitch: 1.25 }); w.toast(text); }
}

/** The room is up (World.loadRoom): the posts can be stood at, whoever is asking is there, and the way back is kept or let go. */
export function postsEntered(w: World) {
  caller = null; quiet = 0; since = 0;
  if (w.room.id !== REST_ID) {
    if (run(w)) return;
    delete w.save.posts?.back;
    // Whoever would have come on the road is in this camp already: a mark says there is something to hear.
    const id = w.classic.storyEnabled && w.save.replay === undefined ? asked(w) : null, n = id && w.classic.story.npc(WHO[id]!);
    if (id && n) w.classic.add(new AskMark(n, 58, () => asked(w) === id && !G.inCutscene));
    return;
  }
  if (!w.classic.storyEnabled) return;
  const s = w.save, go = w.classic, sign = restSigns(s), st = go.story;
  stand(w);
  if (postOpen(s, 'field')) go.add(new PostStand(POST_X.field!, 'Go out to the field', () => void askAt(w, 'field', startOf(w, 'field'))));
  if (postOpen(s, 'wall')) go.add(new PostStand(POST_X.wall!, 'Keep the Watch', () => void askAt(w, 'wall', startOf(w, 'wall')), sign.lamps ? [58, 60 + sign.lamps * 6] : null));
  if (postOpen(s, 'proving')) go.add(new PostStand(POST_X.proving!, 'Stand in the ring', () => { if (waits(w, 'proving')) void askAt(w, 'proving', startOf(w, 'proving')); else { showMode('trial'); openMenu('modes'); } }, sign.ring ? [18, 50 + sign.ring * 6] : null));
  if (postOpen(s, 'wilds')) go.add(new PostStand(POST_X.wilds!, 'Cross the Wilderness', () => { s.spawn = 'wilds'; void askAt(w, 'wilds', startOf(w, 'wilds')); }));
  for (const id of ['wall', 'board', 'field', 'proving', 'wilds'] as const) { const n = waits(w, id) && st.npc(WHO[id]!); if (n && (id === 'wall' || id === 'board' || Math.abs(n.x - AT[id]! * TILE) < 40)) go.add(new AskMark(n, 58, () => waits(w, id) && !G.inCutscene)); }
  for (let i = 0; i < Math.min(sign.settlers, settings.quality === 'low' ? 2 : 6); i++) go.add(new Settler(SETTLER_X[i], i));
}

/** In the Rest the marker leads to whoever is asking; elsewhere the road's own objective stands. */
const goal: GuidePoint = { target: { room: REST_ID, x: 0, y: 0, label: '' }, point: { x: 0, y: 0 }, viaExit: false, dir: { x: 0, y: 1 } };
export function restGuide(w: World): GuidePoint | null {
  if (w.room.id !== REST_ID) return null;
  const at = waits(w, 'wall') && !w.save.posts!.told?.wall ? 'wall' : waits(w, 'board') ? 'board' : null;
  if (!at) return null;
  const x = at === 'wall' ? AZRIEL_X : REST_BOARD_X;
  goal.target.x = goal.point.x = x * TILE; goal.target.y = goal.point.y = restY(x);
  goal.target.label = at === 'wall' ? 'Azriel, at the gate' : 'Mara\'s board, on the plaza';
  return goal;
}

/** Hung on the shared story, the Rest, its board, the altars and the menu while this World stands. */
export function installPosts(w: World) {
  arriving = null; caller = null;
  storyHost.endLabels = (n) => (n === 1 && waits(w, 'wall') ? { next: 'Bring them home', stay: 'Stay in Hearthward', waits: 'Below the Ashen Road lies the valley Mara wrote down. The road east can wait one night.' } : null);
  storyHost.afterChapter = (n) => (n !== 1 || !waits(w, 'wall') ? null : (async () => {
    await G.ui.fade(1, 0.8);
    w.loadRoom(REST_ID, 'left');
    await G.ui.fade(0, 0.8);
    return true;
  })());
  // Whoever would have come to ask is here already: they ask when they are spoken to.
  storyHost.aside = (who) => { const id = asked(w); return id && WHO[id] === who && !run(w) && !caller?.off && w.save.replay === undefined ? deliverHere(w, id) : aside(w, who); };
  restHost.arrive = () => {
    const p = w.save.posts!, back = p.seen.field && Number(fieldOf(w.save).runs) > 0 && !p.shown?.field_back && !p.had && !w.save.ng && !allPosts;
    const play = waits(w, 'wall') && (w.save.settlement?.seen ?? -1) < 0 ? arrival : p.seen.wall && p.told?.wall && !p.shown?.morning && !w.save.ng ? morning : back ? fieldBack : null;
    if (!play) { if (!allPosts && w.save.replay === undefined && (w.save.settlement?.seen ?? -1) >= 0) void look(w); return null; }
    sceneNow.coming = true;
    arriving = play(w).finally(() => { arriving = null; sceneNow.coming = false; });
    return arriving;
  };
  restHost.talk = (who) => {
    const id = (['wall', 'board', 'field', 'proving', 'wilds'] as const).find((x) => WHO[x] === who && waits(w, x));
    if (id === 'board') return board(w).then(openBoard);
    if (id) return askAt(w, id, startOf(w, id));
    const l = line(w, who);
    if (!l) return null;
    note(w, `line_${l[0]}`); w.persist();
    return w.classic.story.say([{ who: l[1], text: l[3] }]).then(() => {});
  };
  restHost.board = () => (waits(w, 'board') ? board(w).then(() => {}) : null);
  boardHost.above = () => today(w);
  boardHost.folk = () => { const n = Math.floor(Number(fieldOf(w.save).folk) || 0); return n > 0 ? `${int(n)} came in by the field road.` : null; };
  // The menu's page of the posts, and the ones who are asking.
  modeHost.label = 'The Rest';
  modeHost.hidden = () => { const p = w.save.posts!; return !p.had && !allPosts && !w.save.visited.includes(REST_ID) && !PLACES.some((id) => p.seen[id]); };
  modeHost.next = () => { const id = nextShut(w.save, [...PLACES, ...RING]); return id && hint(id); };
  modeHost.asks = (m) => { const id = POST_OF[m]; return id && WHO[id] && postState(w.save, id) === 'asked' ? NAMES[WHO[id]!] : null; };
  modeHost.enter = (m, start) => { const id = POST_OF[m]; if (id) w.toPost(id, start); else start(); };
  modeHost.ring = { where: 'on the rise at the Rest', more: ' Azriel will be at the stones.', hint: 'The proving ring stands at Remnant\'s Rest: endless rounds that grow with you. Travel there from any altar.' };
  altarHost.first = (id) => {
    const b = w.save.posts?.back;
    if (id !== REST_ID || !b || !ROOMS[b.room]) return null;
    return { k: 'altar_road', icon: 'journey', name: 'Return to the road', sub: ROOMS[b.room].name, go: () => { void walkOut(w, b.room, b.spawn).then(() => G.ui.fade(0, 0.35)); } };
  };
  hintHost.line = () => { const id = w.room.id === REST_ID || w.save.replay !== undefined ? null : asking(w); return id ? `${NAMES[WHO[id]!]} waits at the Rest.` : null; };
  w.events.once('shutdown', () => {
    storyHost.endLabels = storyHost.afterChapter = storyHost.aside = null;
    restHost.arrive = restHost.talk = restHost.board = boardHost.above = boardHost.folk = null;
    modeHost.label = modeHost.hidden = modeHost.next = modeHost.asks = modeHost.enter = modeHost.ring = altarHost.first = hintHost.line = null;
    caller = null; sceneNow.coming = false;
    G.ui?.caption(null);
  });
}
const deliverHere = async (w: World, id: 'field' | 'wilds') => { if (caller) { caller.off = true; caller.n.walkTo = null; caller.t = -1e6; const c = caller; await deliver(w, id); if (caller === c) c.t = 4; } else await deliver(w, id); };
/** The first time he comes in from the field: who came through the gate, or did not. */
async function fieldBack(w: World) {
  const st = w.classic.story;
  note(w, 'field_back'); w.persist();
  await new Promise((r) => w.time.delayedCall(700, r));
  if (!here(w)()) return;
  await st.say([{ who: 'tobiah', text: Number(fieldOf(w.save).events?.caravan) > 0 ? FIELD_BACK.in : FIELD_BACK.out }]);
}
export { POST_X };
