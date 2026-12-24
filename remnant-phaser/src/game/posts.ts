// The posts of Remnant's Rest: which of the game's other ways to play are open, for the whole game. The Watch is the
// Rest's wall, the Horde the field outside its gate, the Trial and its kin the proving ring, the Wilderness the way to
// it, and the Day is Mara's board. The home screen, the pause menu, the altars, the Day and the Rest all ask here.
//
// A post opens the moment its condition is true. Its scene (postScenes.ts) plays the first time the player goes there,
// so one that is missed, skipped or put off never keeps anyone out: `asked` is open with someone waiting, `kept` is
// open and seen. Once open it is written down for good, since New Game+ clears the marks it was opened by.
// Only the save and numbers: no scene, no DOM. The home screen loads this, so it stays small.
import { bestRounds } from '../../../remnant/src/game/board';
import { rushRoster } from '../../../remnant/src/game/rushKeys';
import { hasRoom } from './roomFacts';
import type { PhaserSave } from './save';

export type PostId = 'wall' | 'board' | 'field' | 'proving' | 'wilds' | 'daily' | 'rush' | 'gauntlet' | 'extreme';
type Marks = Partial<Record<PostId, 1>>;
export interface PostsSave {
  /** Begun before the posts were asked for one at a time: the rules it was begun under hold for it for good. */
  had?: true;
  open: Marks;
  /** Its scene has been played, or was skipped. */
  seen: Marks;
  /** Someone has come (or asked) once; they do not come again. */
  told?: Marks;
  /** Where on the road the hero was called from. */
  back?: { room: string; spawn: string };
  /** Small things of the Rest already shown, and at what count. */
  shown?: Record<string, number>;
}

/** The posts in the order the journey opens them: the places of the Rest, and what the ring holds besides the Trial. */
export const PLACES: PostId[] = ['wall', 'field', 'proving', 'wilds'], RING: PostId[] = ['daily', 'rush', 'gauntlet', 'extreme'];
const ALL: PostId[] = ['wall', 'board', 'field', 'proving', 'daily', 'wilds', 'rush', 'gauntlet', 'extreme'];
/** The post a mode belongs to (the menus' and the home screen's names for them). */
export const POST_OF: Record<string, PostId> = { board: 'board', watch: 'wall', horde: 'field', trial: 'proving', contracts: 'proving', wilds: 'wilds', daily: 'daily', rush: 'rush', gauntlet: 'gauntlet', extreme: 'extreme' };

const HINT: Record<PostId, string> = {
  wall: 'There is a place past Hearthward the road does not show.', board: 'There is a place past Hearthward the road does not show.',
  field: 'Tobiah hears something beyond the gate at night.', proving: 'Old stones stand in a ring near the Rest. No one says yet what they were for.',
  wilds: 'Mara has names written down of people who have not arrived.', daily: 'Stand five rounds in the ring.', rush: 'Mara is still writing the roll of the fallen crowns.',
  gauntlet: 'Stand ten rounds, or finish Chapter IV.', extreme: 'Stand twenty rounds, or finish Chapter VI.',
};
export const hint = (id: PostId) => HINT[id];

/** The checks' way in (?debug&posts): every post open and kept, with no scene, with a save or without one. */
export const allPosts = typeof location !== 'undefined' && ['debug', 'posts'].every((k) => new URLSearchParams(location.search).has(k));
const num = (v: unknown) => (typeof v === 'number' && v > 0 ? v : 0);

/** Its own mark on the journey, by which it opens and is asked for. */
export function met(s: PhaserSave, id: PostId): boolean {
  const f = s.flags, best = num(f.trial_best);
  switch (id) {
    case 'wall': case 'board': return !!f.ending_done;
    case 'field': return !!f.gate_open || !!s.defeated?.includes('gatekeeper');
    case 'proving': return !!f.ch3_intro;
    case 'wilds': return !!f.ch3_done;
    case 'daily': return best >= 5 && postOpen(s, 'proving');
    case 'rush': return !!f.captives_freed && postOpen(s, 'proving');
    case 'gauntlet': return (best >= 10 || !!f.ch4_done) && postOpen(s, 'proving');
    case 'extreme': return (best >= 20 || !!f.ch6_done) && postOpen(s, 'proving');
  }
}
/** The rules before the posts: the Watch and the Horde always, the rest with the covenant relic (or a round ever stood,
 * this device's boards among them), the Rush at two bosses. */
function metBefore(s: PhaserSave, id: PostId): boolean {
  if (id === 'wall' || id === 'field' || id === 'board') return true;
  if (id === 'rush') return rushRoster(s.defeated ?? []).length >= 2;
  const f = s.flags;
  return !!f.relic_taken || num(f.trial_best) > 0 || num(f.boss_trial_best) > 0 || !!s.trialMilestones?.length || bestRounds(false) > 0 || bestRounds(true) > 0;
}

export function postOpen(s: PhaserSave | null, id: PostId): boolean {
  if (allPosts) return true;
  return !!s && (!!s.posts?.open?.[id] || (s.posts?.had ? metBefore(s, id) : false) || met(s, id));
}
/** (Nobody asks in New Game+ or in a replay, where no scene of theirs plays.) */
export function postState(s: PhaserSave | null, id: PostId): 'shut' | 'asked' | 'kept' {
  return !postOpen(s, id) ? 'shut' : allPosts || s!.ng || s!.replay !== undefined || s!.posts?.had || s!.posts?.seen?.[id] ? 'kept' : 'asked';
}
/** Whether what the Day pays is spoken of: it is paid from the first, and said once Mara has shown him her board. */
export const dayTold = (s: PhaserSave) => postState(s, 'board') !== 'asked';
/** Write down whatever is open and not yet written; returns those posts. */
export function latchPosts(s: PhaserSave): PostId[] {
  const p = (s.posts ??= { open: {}, seen: {} }), now = allPosts ? [] : ALL.filter((id) => !p.open[id] && postOpen(s, id));
  for (const id of now) p.open[id] = 1;
  return now;
}
/** The first post still shut, of all of them or of `of`. */
export const nextShut = (s: PhaserSave | null, of: PostId[] = ALL): PostId | null => of.find((id) => !postOpen(s, id)) ?? null;

const isMap = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const marks = (v: unknown): Marks => (isMap(v) ? Object.fromEntries(ALL.filter((id) => v[id]).map((id) => [id, 1])) : {});
/** What the journey is already past when the posts come to it: nobody introduces themselves to him now. */
const past = (s: PhaserSave): Marks => Object.fromEntries((s.flags ? ALL.filter((id) => met(s, id)) : []).map((id) => [id, 1]));
/** As a save is read: one begun before the posts keeps the old rules, a new one starts with nothing open. Damage falls to
 * the old rules, never to shut. */
export function settlePosts(s: PhaserSave) {
  const p: unknown = s.posts;
  if (p === undefined) {
    const begun = !!s.visited?.length || num(s.playtime) > 0 || !!s.watch || !!s.horde;
    s.posts = begun ? { had: true, open: {}, seen: past(s) } : { open: {}, seen: {} };
    return;
  }
  const whole = isMap(p) && isMap(p.open) && isMap(p.seen), q = isMap(p) ? p : {}, back = q.back;
  s.posts = { ...(whole && !q.had ? {} : { had: true as const }), open: marks(q.open), seen: whole ? marks(q.seen) : past(s) };
  if (q.told) s.posts.told = marks(q.told);
  if (isMap(back) && typeof back.room === 'string' && hasRoom(back.room)) s.posts.back = { room: back.room, spawn: String(back.spawn ?? 'start') };
  if (isMap(q.shown)) s.posts.shown = Object.fromEntries(Object.entries(q.shown).filter(([, n]) => num(n) > 0)) as Record<string, number>;
}
/** New Game+: what was open stays open, and nobody asks twice. `s` is the new cycle's copy of `old`. */
export function carryPosts(old: PhaserSave, s: PhaserSave) {
  const p = (s.posts ??= { had: true, open: {}, seen: {} });
  for (const id of ALL) if (postOpen(old, id)) p.open[id] = p.seen[id] = 1;
  delete p.back;
}
