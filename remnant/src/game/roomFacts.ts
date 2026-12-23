// The few things the save, the chapter list and the home screen ask of the rooms. This edition reads them from the
// rooms themselves; the Phaser build answers from a generated index (remnant-phaser/src/game/roomFacts.ts), so its
// first screen need not carry every room.
import { ROOMS, chapterOf } from './rooms';
import { FALLEN_CHAPTERS } from './fallenChapters';

export { chapterOf };
export const roomName = (id: string): string | undefined => ROOMS[id]?.name;
export const hasRoom = (id: string) => !!ROOMS[id];
/** Whether a chapter's camp has an altar to walk out at. */
export const hasAltar = (id: string) => !!ROOMS[id]?.spawns.altar;

export interface ChapterHead { n: number; roman: string; title: string; hub: string; blurb: string }
/** Chapters VII to XIII as the chapter list shows them. */
export const FALLEN_HEADS: ChapterHead[] = FALLEN_CHAPTERS.map((c) => ({ n: c.n, roman: c.roman, title: c.title, hub: c.hub, blurb: c.intro[1] }));
/** The hidden caches of Chapters VII, VIII and IX. */
export const CROWN_CACHES: string[] = FALLEN_CHAPTERS.filter((c) => c.n <= 9).flatMap((c) => c.caches);

export const CH1_ROOMS = ['sanctuary', 'ashen_road', 'village_square', 'cistern', 'temple_steps', 'temple_hall', 'covenant_chamber', 'crypt', 'upper_gallery', 'archive_vault', 'idol_antechamber', 'idol_sanctum'];
let finds: { chests: string[]; lore: string[] } | null = null;
/** Chapter I's chests and lore stones, read from the room data once. */
export function ch1Finds() {
  if (finds) return finds;
  const chests: string[] = [], lore: string[] = [];
  for (const id of CH1_ROOMS) for (const e of ROOMS[id]?.ents ?? []) {
    if (e.t === 'chest') chests.push(e.id);
    else if (e.t === 'lore') lore.push(e.id);
  }
  return (finds = { chests, lore });
}
