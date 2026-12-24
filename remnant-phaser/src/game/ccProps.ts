// The free public-domain props (art/incoming/cc0/CREDITS.md: trees, graves, a cart, lamps), under the one key the Watch
// and the Horde share, so whichever comes first loads them for both.
import type Phaser from 'phaser';
import propsUrl from '../assets/cc0/props.png';
import propsJson from '../assets/cc0/props.json?url';

export const PROPS = 'watch-props';
/** Call in a scene's preload. */
export function ccProps(sc: Phaser.Scene) { if (!sc.textures.exists(PROPS)) sc.load.atlas(PROPS, propsUrl, propsJson); }
