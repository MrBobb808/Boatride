// Textures once over the wire, and once in memory. With pixel art on, Phaser uploads every picture as it is made and
// then again to set the filter it already has (a third of all uploads on the way into the journey); and each canvas
// texture keeps a blank read-back of itself (40 MB in a busy room) that nothing here reads.
import Phaser from 'phaser';

type Filtered = { glTexture: { minFilter: number; magFilter: number } | null; scaleMode: number };
const NEAREST = 9728;

export function installLeanTextures() {
  const source = Phaser.Textures.TextureSource.prototype as unknown as Filtered & { setFilter(mode: number): void };
  const setFilter = source.setFilter;
  source.setFilter = function (this: Filtered, mode: number) {
    const t = this.glTexture;
    if (mode === 1 && t && t.minFilter === NEAREST && t.magFilter === NEAREST) this.scaleMode = mode;
    else setFilter.call(this, mode);
  };
  const manager = Phaser.Textures.TextureManager.prototype as unknown as { addCanvas(key: string, source: HTMLCanvasElement, skip?: boolean): Phaser.Textures.CanvasTexture | null };
  const addCanvas = manager.addCanvas;
  manager.addCanvas = function (key, source, skip) {
    const t = addCanvas.call(this, key, source, skip) as { imageData: unknown; data: unknown; pixels: unknown; buffer: unknown } | null;
    if (t) t.imageData = t.data = t.pixels = t.buffer = null;
    return t as Phaser.Textures.CanvasTexture | null;
  };
}
