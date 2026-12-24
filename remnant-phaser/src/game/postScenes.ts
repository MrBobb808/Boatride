// How each post of Remnant's Rest is asked for: a short scene by the one who needs it, played the first time the player
// goes there. Chapter I ends by bringing Hearthward's people to the Rest; Azriel asks for a second watchman on the wall
// (the Watch), and Mara keeps a board of what each day needs (the Day). `askAt` is the way to any post that is still
// asking, from the home screen or a menu: it takes the player to it, plays its scene (SCENES) and starts the mode.
// Every scene can be held to skip (skipScene.ts), and none stands between a player and an open post: saying no, or never
// going, leaves it open. Installed by the World; the shared code's hooks do nothing without it.
import type Phaser from 'phaser';
import { TILE } from '../shared';
import { G } from '../classic/shim/ctx';
import { sfx } from '../classic/shim/audio';
import { storyHost } from '../../../remnant/src/game/story';
import { restHost } from '../../../remnant/src/game/settlement';
import { REST_ID, REST_BOARD_X } from '../../../remnant/src/game/restRoom';
import { cinema } from '../../../remnant/src/game/cinema';
import { sceneSkip } from '../../../remnant/src/game/sceneSkip';
import { boardHost, openBoard } from '../../../remnant/src/ui/settlement';
import { h } from '../../../remnant/src/ui/dom';
import { ic } from '../../../remnant/src/ui/kit';
import { int } from '../../../remnant/src/core/fmt';
import type { GuidePoint } from '../../../remnant/src/game/guide';
import { settings } from '../classic/shim/settings';
import { postOpen, allPosts, type PostId } from './posts';
import { settleDay, progress, MARKS } from './day';
import { AZRIEL_X, POST_X, restY } from './restPosts';
import type { World } from '../scenes/World';

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const mark = (w: World, id: PostId, how: 'seen' | 'told' = 'seen') => { const p = w.save.posts!; (p[how] ??= {})[id] = 1; w.persist(); };
/** Open, and its scene still to be played: never in a replay, New Game+, a check with every post open, or without the story. */
export const waits = (w: World, id: PostId) => w.classic.storyEnabled && !allPosts && !w.save.ng && w.save.replay === undefined && !w.save.posts?.seen[id] && postOpen(w.save, id);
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
  const st = w.classic.story, alive = here(w), y = restY(20) - 60;
  st.cine(true);
  await cinema.run(async (c) => {
    await c.hold(0.6);
    void st.walkPlayer(23 * TILE, 96);
    await c.pan(38 * TILE, y, calm() ? 0 : 3);
    await c.title('Remnant\'s Rest', 'The valley past the ash', 2.4);
    await c.pan(25.5 * TILE, y, calm() ? 0 : 1.4);
    if (!c.ok()) return;
    await st.say([
      { who: 'narrator', text: 'A few people, a few tents, and a fire someone has kept in.' },
      { who: 'mara', text: 'You found it. I had it in the margin. I will have to write it properly now.' },
      { who: 'tobiah', text: 'It is not much of a town.' },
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

// ---------------------------------------------------------------- the way to a post that is asking

/** Each post's scene: true to start its mode. One without a scene yet is taken as asked and answered. */
const SCENES: Partial<Record<PostId, (w: World) => Promise<boolean>>> = { wall, board };

/** Go to a post that is still asking: to the Rest and its own spot there, its scene, then `start`. */
export async function askAt(w: World, id: PostId, start: () => void) {
  const scene = SCENES[id];
  if (!waits(w, id) || !scene) {
    // (A journey begun before the posts still has Chapter I's own scene of it to come.)
    if (!w.save.posts!.had && !w.save.posts!.seen[id]) mark(w, id);
    start(); return;
  }
  const away = w.room.id !== REST_ID;
  if (away || Math.abs(w.player.x / TILE - POST_X[id]!) > 18) {
    // Where the road was left, to be gone back to.
    if (away) w.save.posts!.back = { room: w.save.room, spawn: w.save.spawn };
    await G.ui.fade(1, 0.35);
    w.loadRoom(REST_ID, id);
    await G.ui.fade(0, 0.35);
    if (arriving) await arriving;
  }
  if (await scene(w)) { mark(w, id); start(); }
}
/** The scene the Rest opened with, while it plays. */
let arriving: Promise<void> | null = null;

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

/** Hung on the shared story, the Rest and its board while this World stands. */
export function installPosts(w: World) {
  arriving = null;
  storyHost.endLabels = (n) => (n === 1 && waits(w, 'wall') ? { next: 'Bring them home', stay: 'Stay in Hearthward', waits: 'Below the Ashen Road lies the valley Mara wrote down. The road east can wait one night.' } : null);
  storyHost.afterChapter = (n) => (n !== 1 || !waits(w, 'wall') ? null : (async () => {
    await G.ui.fade(1, 0.8);
    w.loadRoom(REST_ID, 'left');
    await G.ui.fade(0, 0.8);
    return true;
  })());
  storyHost.aside = (who) => aside(w, who);
  restHost.arrive = () => {
    const p = w.save.posts!;
    const play = waits(w, 'wall') && (w.save.settlement?.seen ?? -1) < 0 ? arrival : p.seen.wall && p.told?.wall && !p.shown?.morning && !w.save.ng ? morning : null;
    if (!play) return null;
    arriving = play(w).finally(() => { arriving = null; });
    return arriving;
  };
  restHost.talk = (who) => (who === 'azriel' && waits(w, 'wall') ? askAt(w, 'wall', () => w.enterWatch('wall')) : who === 'mara' && waits(w, 'board') ? board(w).then(openBoard) : null);
  restHost.board = () => (waits(w, 'board') ? board(w).then(() => {}) : null);
  boardHost.above = () => today(w);
  w.events.once('shutdown', () => {
    storyHost.endLabels = storyHost.afterChapter = storyHost.aside = null;
    restHost.arrive = restHost.talk = restHost.board = boardHost.above = null;
    G.ui?.caption(null);
  });
}
export { POST_X };
