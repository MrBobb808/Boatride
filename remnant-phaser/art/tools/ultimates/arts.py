"""The transformed heroes' abilities (src/game/formArts.ts): one sheet of drawn effects a hero, three rows of six frames.
python3 arts.py ask [hero...] draws them (generate.py's rules and limit); python3 arts.py pack writes
src/assets/arts-<hero>.webp, and arts-<hero>-3.webp, the same strokes in the third form's colours."""
import sys, os, colorsys
import numpy as np
from PIL import Image
import drawings, generate
ROWS = dict(
    elior=[('a jagged thorn of black shadow edged in glowing violet, bursting straight up out of the ground', 'growing from the bottom of the cell: a crack of violet light on the ground', 'the point breaking out, short', 'shooting up, tall and curved, splinters flying', 'at its full height, broad at the root, a second smaller thorn beside it', 'cracking, violet light through it', 'falling apart into smoke and sparks'),
           ('one great sword slash made of black shadow with a burning violet edge, a wide crescent sweeping to the right', 'a thin bright line at the left', 'the crescent opening', 'the full crescent, widest, trailing shadow', 'the crescent moved right, edge breaking', 'long shreds of shadow', 'last violet sparks'),
           ('two great ragged wings of black shadow with glowing violet edges, seen from the front', 'folded shut into a tall closed bud', 'folded shut, violet light in the seams', 'beginning to part', 'half open, light behind', 'thrown wide open, shards flying outward', 'breaking up into feathers of smoke')],
    tirzah=[('a single long feather of golden light flying to the right like an arrow, point to the right, with a short bright trail', 'steady', 'its barbs rippling', 'brighter at the point', 'its barbs rippling the other way', 'steady, trail longer', 'steady, trail shorter'),
            ('a shaft of pale gold sunlight falling from the top of the cell to the ground at the bottom, with a splash of light where it lands', 'a thin line from above', 'wider, the first splash', 'a broad shaft, a crown of golden splinters at the ground', 'at its brightest, widest splash', 'narrowing, splinters falling', 'a last thread and motes'),
            ('a ring of dawn light seen from the front, long pointed golden sun-rays standing all round it, empty in the middle', 'a small bright ring', 'larger, short rays', 'larger, long sharp rays', 'the largest that fits, rays longest, rose at the tips', 'the ring breaking into arcs', 'scattered golden arcs and motes')],
    uri=[('a winged serpent made wholly of fire flying to the right, open jaws, long body behind it in waves', 'body in one high wave, wings up', 'the wave moved on, wings halfway', 'body in one low wave, wings down', 'the wave moved on, wings rising', 'jaws wide, wings up', 'jaws closing, wings halfway'),
         ('a whirlpool of fire seen from the front, spiral arms winding into a dark red heart', 'small, first arms', 'larger, turning', 'the largest, turning, bright heart', 'the same size, turned a sixth further, drawn tight', 'collapsed to a small white-hot ball', 'burst open in all directions'),
         ('a standing wave of fire, a wall of flame rolling to the right with a curling crest, rising from the bottom of the cell', 'crest high', 'crest leaning over', 'flames splitting, second crest behind', 'crest high again, different tongues', 'crest leaning over, different tongues', 'flames splitting, sparks above')],
    barak=[('three parallel claw slashes of blue-white lightning, curved, flying to the right', 'thin and close together', 'opening', 'full, white-hot, small bolts at the ends', 'full, moved right, flickering', 'breaking into zigzag pieces', 'last sparks'),
           ('a roar of thunder made visible: curved rings of blue lightning and torn air widening to the right from a point at the left', 'one small tight arc at the left', 'two arcs', 'three wide arcs with bolts between them', 'four arcs filling the cell', 'the arcs breaking up on the right', 'last pieces at the right edge'),
           ('an upright post of blue-white lightning standing on the ground from the bottom of the cell to the top, a knot of light at its foot and at its head', 'steady', 'its zigzag different', 'different again, bright', 'thin moment', 'different again', 'bright, small forks')])
STY = 'Style: hand-drawn 2D effects animation from a top Japanese animation studio: bold cel shading in three or four flat tones, crisp tapered shapes, dark outline only where the shape is dark, white-hot hearts, clear silhouettes that read when small. '
for h, rows in ROWS.items():
    drawings.ALL[f'arts-{h}'] = dict(size='1920x960', quality='high', background='transparent', prompt=
        'A sprite sheet of three hand-drawn effect animations for a 2D game, on a fully transparent background: exactly 6 columns by 3 rows of equal square cells. Each row is one animation, six consecutive frames read left to right. Every frame is centred in its own cell with clear empty space on all sides; nothing touches or crosses into a neighbouring cell.\n\n'
        + '\n'.join(f'ROW {i + 1}: {r[0]}. ' + ' '.join(f'Frame {j + 1}: {t}.' for j, t in enumerate(r[1:])) for i, r in enumerate(rows))
        + '\n\nOnly the effects: no people, no ground, no scenery, no text, no numbers, no lines between cells, no glow haze over the empty space.\n\n' + STY)
CELL = 192


def recolour(a, hero):
    """The third form's colours over the same light and dark."""
    rgb = a[..., :3].astype(np.float32) / 255; l = rgb.max(-1); s = l - rgb.min(-1)
    ramp = dict(elior=['#1a0508', '#8c1a1e', '#ff5a2a', '#ffd27a', '#fffdf0'], tirzah=['#6a3a08', '#e09a1e', '#ffd04a', '#fff0a8', '#ffffff'],
                uri=['#4a0a1a', '#e0305a', '#ff9a6a', '#ffe9b8', '#ffffff'], barak=['#14161c', '#5a6478', '#b8c8dc', '#eef6ff', '#ffffff'])[hero]
    c = np.array([[int(x[i:i + 2], 16) for i in (1, 3, 5)] for x in ramp], np.float32)
    # Fire goes from red (saturated) to white: light is how far it has left red behind. Shadow and storm go by brightness.
    t = (rgb @ np.array([.3, .5, .2], np.float32)) if hero in ('elior', 'barak') else (0.45 * l + 0.55 * (1 - s)) if hero == 'tirzah' else np.clip(0.15 + rgb[..., 1] * 0.75 + rgb[..., 2] * 0.35, 0, 1) * np.clip(l * 1.2, 0, 1)
    if hero == 'elior': t = np.clip(t * 1.5, 0, 1)
    if hero == 'barak': t = np.clip(t * 1.25, 0, 1)
    x = np.clip(t, 0, 1) * 4; i = np.minimum(3, x.astype(int)); f = (x - i)[..., None]
    out = a.copy(); out[..., :3] = c[i] * (1 - f) + c[i + 1] * f; return out


if __name__ == '__main__':
    heroes = [h for h in sys.argv[2:]] or list(ROWS)
    if sys.argv[1] == 'ask':
        from concurrent.futures import ThreadPoolExecutor
        with ThreadPoolExecutor(4) as ex:
            for r in ex.map(generate.draw, [f'arts-{h}' for h in heroes]): print(r)
        print(f'spent so far: ${generate.spent():.2f}')
    else:
        dest = os.path.join(generate.HERE, '../../../src/assets')
        for h in heroes:
            im = Image.open(f'{generate.RAW}/arts-{h}.png').convert('RGBA'); a = np.asarray(im).copy(); a[a[..., 3] < 20] = 0
            im = Image.fromarray(a).resize((CELL * 6, CELL * 3), Image.LANCZOS)
            for tail, x in (('', im), ('-3', Image.fromarray(recolour(np.asarray(im), h)))):
                p = f'{dest}/arts-{h}{tail}.webp'; x.save(p, quality=82, alpha_quality=90, method=6); print(p, os.path.getsize(p))
