import { defineConfig, type Plugin } from 'vite';
import { resolve, relative, sep } from 'node:path';

// The Phaser rebuild shares engine-free data (rooms, tiles, items) and the PNG
// sprite sheets with ../remnant until the old engine is retired. The original
// bosses and foes run on Phaser through the classic layer (src/classic): when
// one of their modules imports an engine service, it gets the Phaser-side
// stand-in from src/classic/shim instead.
const ORIGINAL = resolve(__dirname, '../remnant/src');
const SHIMS: Record<string, string> = {
  'game/world.ts': 'src/classic/shim/world.ts',
  'app.ts': 'src/classic/shim/app.ts',
  'game/save.ts': 'src/classic/shim/save.ts',
  'game/roomFacts.ts': 'src/game/roomFacts.ts',
  'core/update.ts': 'src/classic/shim/update.ts',
  'ui/hud.ts': 'src/classic/shim/hud.ts',
  'game/ctx.ts': 'src/classic/shim/ctx.ts',
  'audio/audio.ts': 'src/classic/shim/audio.ts',
  'audio/music.ts': 'src/classic/shim/music.ts',
  'core/settings.ts': 'src/classic/shim/settings.ts',
  'render/lighting.ts': 'src/classic/shim/lighting.ts',
  'core/input.ts': 'src/classic/shim/input.ts',
};

function classicShims(): Plugin {
  return {
    name: 'classic-shims',
    enforce: 'pre',
    async resolveId(source, importer, opts) {
      if (!importer || !importer.startsWith(ORIGINAL)) return null;
      const r = await this.resolve(source, importer, { ...opts, skipSelf: true });
      if (!r) return null;
      const shim = SHIMS[relative(ORIGINAL, r.id).split(sep).join('/')];
      return shim ? resolve(__dirname, shim) : null;
    },
  };
}

// Phaser 4.3 ships World3D in its bundle; the game draws no 3D and fights only with Arcade, so the build compiles
// Phaser from its own source through its Arcade-only entry with World3D left out (Phaser's phaser-no-3d.js does the
// same with Matter kept in). The flags are those of Phaser's own webpack build (config/webpack.dist.config.js). The
// dev server keeps the prebuilt ESM bundle, which has the same API.
const PHASER_SRC = resolve(__dirname, 'node_modules/phaser/src');
const PHASER_ENTRY = resolve(PHASER_SRC, 'phaser-arcade-physics.js');
const PHASER_FLAGS: Record<string, string> = {
  CANVAS_RENDERER: 'true', WEBGL_RENDERER: 'true', WEBGL_DEBUG: 'false', EXPERIMENTAL: 'false', FEATURE_SOUND: 'true',
};
function leanPhaser(): Plugin {
  return {
    name: 'lean-phaser',
    apply: 'build',
    enforce: 'pre',
    resolveId(source) { return source === 'phaser' ? PHASER_ENTRY : null; },
    transform(code, id) {
      if (!id.startsWith(PHASER_SRC)) return null;
      let out = code.replace(/typeof (CANVAS_RENDERER|WEBGL_RENDERER|WEBGL_DEBUG|EXPERIMENTAL|FEATURE_SOUND)\b/g, (_, k: string) => PHASER_FLAGS[k]);
      if (id === PHASER_ENTRY) {
        const world3d = "Extend(true, Phaser.GameObjects, require('./gameobjects/world3d'));";
        if (!out.includes(world3d)) this.error('Phaser\'s entry changed: World3D is no longer merged where the build expects');
        out = out.replace(world3d, '').replace('global.Phaser = Phaser;', 'globalThis.Phaser = Phaser;');
      }
      return out === code ? null : { code: out, map: null };
    },
  };
}

export default defineConfig({
  base: './',
  // Reuse the recorded soundtrack and install icons; no duplicate source assets.
  publicDir: '../remnant/public',
  plugins: [classicShims(), leanPhaser()],
  build: { target: 'es2020', chunkSizeWarningLimit: 2000, reportCompressedSize: false },
  server: { host: true, port: 5174, fs: { allow: ['..'] } },
});
