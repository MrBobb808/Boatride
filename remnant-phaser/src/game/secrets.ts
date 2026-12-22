// The hidden rooms (the roadmap's Big swing B, step 2; this build only): three secrets in each of Chapters II, X and
// XIV. The shared rooms are patched once as the game starts, as pilot.ts patches Chapter I: a mouth in the rock behind
// a waymark (waymarkData.ts), and past it a small room of its own that no map shows until it has been entered.
//
// Every secret has a waymark and a second way in, and none is in a plain jump's reach (about four rows and a half):
//   the ring's    from the ledge near by, the Eagle Plume's second jump and an air dash;
//   the vent's    the same from a ledge near by; a well-timed air dash is enough for two (the Kiln, the Ember Hollow);
//   the wall's    any hero's blows, or the Trumpet.
// This is the light half, which the save reads on the first screen: what they are and which are found. The rooms
// themselves are cut in secretRooms.ts, with the journey.
import type { PhaserSave } from './save';

export type SecretMark = 'ring' | 'vent' | 'crack';
/** `item`: the keepsake or the Page (a key item); a legendary cache rolls its piece when it is opened. */
export interface Secret { id: string; ch: 2 | 10 | 14; parent: string; mark: SecretMark; gift: 'legend' | 'keepsake' | 'page'; item?: string }
/** A secret's id is its room's; its chest's is `<id>_cache`; the waymark's and the parent's spawn are the id too. */
export const SECRETS: Secret[] = [
  { id: 'hid_kiln', ch: 2, parent: 'brickworks', mark: 'vent', gift: 'page', item: 'psalter_5' },
  { id: 'hid_gallery', ch: 2, parent: 'hall_of_tongues', mark: 'ring', gift: 'legend' },
  { id: 'hid_names', ch: 2, parent: 'tower_lower', mark: 'crack', gift: 'keepsake', item: 'keep_mould' },
  { id: 'hid_lookout', ch: 10, parent: 'stormwall_cliffs', mark: 'ring', gift: 'legend' },
  { id: 'hid_scrolls', ch: 10, parent: 'drowned_library', mark: 'vent', gift: 'keepsake', item: 'keep_jar' },
  { id: 'hid_cellar', ch: 10, parent: 'chittim_harbor', mark: 'crack', gift: 'keepsake', item: 'keep_lamp' },
  { id: 'hid_cleft', ch: 14, parent: 'steep_places', mark: 'ring', gift: 'legend' },
  { id: 'hid_ember', ch: 14, parent: 'gog_ascent', mark: 'vent', gift: 'legend' },
  { id: 'hid_press', ch: 14, parent: 'watch_hill', mark: 'crack', gift: 'keepsake', item: 'keep_bell' },
];
/** The keepsakes that stand in Remnant's Rest once found (game/keepsakes.ts draws them), in their places on the stone. */
export const KEEPSAKES: { id: string; name: string; desc: string }[] = [
  { id: 'keep_mould', name: 'The Brickmaker\'s Mould', desc: 'A wooden brick mould, one name cut small on the inside of every wall.' },
  { id: 'keep_jar', name: 'The Dry Jar', desc: 'A sealed scroll jar. The library drowned around it and not a drop got in.' },
  { id: 'keep_lamp', name: 'The Harbour Lamp', desc: 'The hand lamp the keepers of Chittim carried up the tower. It still takes a flame.' },
  { id: 'keep_bell', name: 'The Vintage Bell', desc: 'A small bell rung when the grapes came in. Hidden from the host, clapper and all.' },
];

export const chestOf = (s: Secret) => `${s.id}_cache`;
export const secretByChest = (chest: string) => SECRETS.find((s) => chestOf(s) === chest);
export const secretsOf = (ch: number) => SECRETS.filter((s) => s.ch === ch);
export const secretFound = (s: PhaserSave, id: string) => !!s.secretsFound?.includes(id);
export const secretCount = (s: PhaserSave, ch: number) => secretsOf(ch).filter((x) => secretFound(s, x.id)).length;
/** The Chapters page's few words for a chapter that hides rooms: " · Hidden rooms 1/3". Never "secrets" or "caches":
 * these chapters count three or more hidden caches of their own (CH2_SECRETS and the like). */
export const secretNote = (s: PhaserSave, ch: number) => { const n = secretsOf(ch).length; return n ? ` · Hidden rooms ${secretCount(s, ch)}/${n}` : ''; };

/** Marks a secret found. False if it was already: it never pays twice. */
export function findSecret(s: PhaserSave, id: string) {
  if (secretFound(s, id)) return false;
  (s.secretsFound ??= []).push(id);
  return true;
}
/** Repairs the list as a save loads: known ids only, once each, and any whose chest the save remembers open. */
export function settleSecrets(s: PhaserSave) {
  const had: unknown[] = Array.isArray(s.secretsFound) ? s.secretsFound : [], opened: unknown[] = Array.isArray(s.opened) ? s.opened : [];
  const found = SECRETS.filter((x) => had.includes(x.id) || opened.includes(chestOf(x))).map((x) => x.id);
  if (found.length) s.secretsFound = found; else delete s.secretsFound;
}
