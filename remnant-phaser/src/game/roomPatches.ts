// What this build changes in the shared rooms, once, before anything of the journey reads them: World.ts imports this
// first. (The home screen asks roomFacts.ts instead, whose index is made from the rooms as they stand after this.)
import { patchChapterOne } from './pilot';
import { patchSecrets } from './secretRooms';
import { registerPsalms } from './psalms';
import { registerWings } from './wings';
import { patchRest } from './restPosts';

// The Chapter I pilot reshapes the shared rooms for this build only (POLISH_PLAN §12c).
patchChapterOne();
// Chapters II, X and XIV hide three rooms each behind the waymarks.
patchSecrets();
// Psalter Pages are key items, and two chests hold one (POLISH_PLAN §12d).
registerPsalms();
// The Bearing Wings, Chapter XIV's gift: a third jump (wings.ts).
registerWings();
// Remnant's Rest: a door at each post, the watch-wall, and Azriel by the gate (restPosts.ts).
patchRest();
