// The shared game/roomFacts.ts for this build, answered from a generated index (scripts/room-index.mjs) so that the
// first screen, the save and the chapter list do not load the rooms (149 KB of them).
import { ROOM_LIST, ALTAR_ROOMS, CH1_CHESTS, CH1_LORE, CROWNS, HEADS } from './roomIndex';
import type { ChapterHead } from '../../../remnant/src/game/roomFacts';

const ROOM = new Map<string, { n: number; name: string }>();
for (const [n, list] of Object.entries(ROOM_LIST)) for (const r of list.split(';')) { const [id, name] = r.split('|'); ROOM.set(id, { n: Number(n), name }); }

export type { ChapterHead };
export const chapterOf = (id: string) => ROOM.get(id)?.n ?? 1;
export const roomName = (id: string): string | undefined => ROOM.get(id)?.name;
export const hasRoom = (id: string) => ROOM.has(id);
const altars = ALTAR_ROOMS.split(' ');
export const hasAltar = (id: string) => altars.includes(id);
export const FALLEN_HEADS: ChapterHead[] = HEADS;
export const CROWN_CACHES = CROWNS.split(' ');
export const CH1_ROOMS = ['sanctuary', 'ashen_road', 'village_square', 'cistern', 'temple_steps', 'temple_hall', 'covenant_chamber', 'crypt', 'upper_gallery', 'archive_vault', 'idol_antechamber', 'idol_sanctum'];
const finds = { chests: CH1_CHESTS.split(' '), lore: CH1_LORE.split(' ') };
export const ch1Finds = () => finds;
