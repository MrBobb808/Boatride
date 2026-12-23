"""A film from its sheets of drawings (generate.py) to what the game plays: python3 film.py <id> [--preview] [--pack].
films/<id>.py says which drawing is shown on which frame, where the camera is, where the foe stands, the sounds and the
name. The file keeps the drawings themselves; the camera, the shake, the washes of light and the foe are played live over
them (src/game/ultimateFilm.ts), so they move at the screen's own rate. --preview leaves preview.mp4 and sheet.png in
$ULT_OUT/<id>, --pack writes src/assets/ultimates/<id>.ult."""
import sys, os, io, json, math, struct, importlib, subprocess
import numpy as np
from PIL import Image, ImageDraw
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, 'films')]
RAW = os.environ.get('ULT_RAW', '/tmp/claude-0/s/382653861705/scratchpad/ult/raw'); OUT = os.environ.get('ULT_OUT', '/tmp/claude-0/s/382653861705/scratchpad/ult/films')
W, H, FPS, Q = 1152, 520, 24, 76; DEST = os.path.join(HERE, '../../../src/assets/ultimates')
_open = {}


def cell(sheet, i, grid=(3, 3), inset=7):
    """Drawing i of a sheet, its edges (where the panels meet) taken off, at the film's size."""
    if sheet not in _open: _open[sheet] = Image.open(f'{RAW}/{sheet}.png').convert('RGB')
    im = _open[sheet]; c, r = grid; w, h = im.width / c, im.height / r; x, y = (i % c) * w, (i // c) * h
    b = [x + inset, y + inset, x + w - inset, y + h - inset]; bw, bh = b[2] - b[0], b[3] - b[1]
    if bw / bh > W / H: d = (bw - bh * W / H) / 2; b[0] += d; b[2] -= d
    else: d = (bh - bw * H / W) / 2; b[1] += d; b[3] -= d
    return im.crop([round(v) for v in b]).resize((W, H), Image.LANCZOS)


def rgb(c): c = c.lstrip('#'); return np.array([int(c[i:i + 2], 16) for i in (0, 2, 4)], np.float32)


def struck(im, dark, light, cut=0.42):
    """An impact frame: the drawing in two inks."""
    a = np.asarray(im, np.float32) / 255; l = a @ np.array([0.35, 0.5, 0.15], np.float32); s = np.clip((l - cut + 0.03) / 0.06, 0, 1); s = (s * s * (3 - 2 * s))[..., None]
    return Image.fromarray((rgb(dark) * (1 - s) + rgb(light) * s).astype(np.uint8))


def ease(k, kind):
    k = max(0.0, min(1.0, k)); return {'lin': k, 'io': k * k * (3 - 2 * k), 'in': k ** 3, 'out': 1 - (1 - k) ** 3, 'snap': 1 - (1 - k) ** 6}[kind]


def keyed(keys, f):
    """Numbers between keys [(frame, (numbers), 'ease')], the ease being the way into that key."""
    if f <= keys[0][0]: return list(keys[0][1])
    for a, b in zip(keys, keys[1:]):
        if f <= b[0]: k = ease((f - a[0]) / max(1e-6, b[0] - a[0]), b[2] if len(b) > 2 else 'io'); return [u + (v - u) * k for u, v in zip(a[1], b[1])]
    return list(keys[-1][1])


def build(id):
    """Frame by frame: which picture, camera (z, x, y, rot), wash (colour, strength), foe. A shot is a dict:
    sheet, cells (default all nine), hold (frames each, a number or a list), grid;
    cam: keys in the shot's own frames of (zoom, x, y, turn in degrees): the point x, y of the drawing (0..1) that is centred;
    shake: [(frame, pixels, frames)]; wash: [(frame, colour, strength, frames)] each fading to nothing;
    ink: {place in cells: (dark, light, frames)} shows that drawing in two inks for its first frames;
    foe: keys of (x, y of the feet, height, tilt) in the drawing's own pixels, then a dict(rim=, lit=[frames]); None: no foe."""
    F = importlib.import_module(id).FILM; pics, at = [], {}; frames = []
    def pic(key, make):
        if key not in at: at[key] = len(pics); pics.append(make())
        return at[key]
    for s in F['shots']:
        cells = s.get('cells', range(9)); hold = s.get('hold', 3); hold = hold if isinstance(hold, (list, tuple)) else [hold] * len(cells); assert len(hold) == len(cells), (id, s['sheet'])
        cam = s.get('cam', [(0, (1.02, 0.5, 0.5, 0))]); f = 0; n = sum(hold)
        for j, (c, h) in enumerate(zip(cells, hold)):
            for q in range(h):
                ink = s.get('ink', {}).get(j); grid = s.get('grid', (3, 3))
                if ink and q < ink[2]: p = pic((s['sheet'], c, ink[:2]), lambda: struck(cell(s['sheet'], c, grid), ink[0], ink[1], ink[3] if len(ink) > 3 else 0.42))
                else: p = pic((s['sheet'], c), lambda: cell(s['sheet'], c, grid))
                z, x, y, r = keyed(cam, f); amp = sum(a * (1 - (f - b) / l) for b, a, l in s.get('shake', []) if b <= f < b + l)
                g = np.random.default_rng(len(frames) * 31); w = max(((k, a * (1 - (f - b) / l)) for b, k, a, l in s.get('wash', []) if b <= f < b + l), key=lambda v: v[1], default=None)
                foe = None
                if s.get('foe'):
                    keys, o = s['foe']; first, last = keys[0][0], o.get('until', n)
                    if first <= f < last: foe = [round(v, 1) for v in keyed(keys, f)] + [int(f in o.get('lit', ())), o.get('rim', '#ff5a3a')]
                frames.append(dict(pic=p, cam=[round(z, 4), round(x, 4), round(y, 4), round(r, 3), round(float(g.uniform(-1, 1)) * amp, 1), round(float(g.uniform(-1, 1)) * amp, 1), int(f == 0)], wash=w and [w[0], round(w[1], 3)], foe=foe, ink=bool(ink and q < ink[2]))); f += 1
    return F, pics, frames


def seen(pic, fr):
    """A frame as the game shows it, for the preview: the foe is a stand-in."""
    im = pic.copy()
    if fr['foe']:
        x, y, h, tilt, lit, rim = fr['foe']; d = Image.new('RGBA', (W, H)); D = ImageDraw.Draw(d); k = h / 100; t = math.radians(tilt)
        body = [(-20, 0), (-26, -34), (-34, -58), (-22, -78), (-12, -84), (-16, -100), (-5, -92), (5, -92), (16, -100), (12, -84), (22, -78), (34, -58), (26, -34), (20, 0), (6, 0), (0, -22), (-6, 0)]
        q = [(x + (u * math.cos(t) - v * math.sin(t)) * k, y + (u * math.sin(t) + v * math.cos(t)) * k) for u, v in body]; D.polygon(q, fill='#ffffff' if lit else '#0d0610', outline=rim, width=4); im.paste(d, (0, 0), d)
    z, x, y, r, sx, sy, _ = fr['cam']; lean = abs(math.sin(math.radians(r))); z = max(z, 1 + lean * W / H + 2 * max(abs(sx) / W, abs(sy) / H))   # as ultimateFilm.ts keeps to the drawing
    mx, my = (0.5 + lean * H / W / 2) / z + abs(sx) / W / z, (0.5 + lean * W / H / 2) / z + abs(sy) / H / z; x, y = min(max(x, min(0.5, mx)), max(0.5, 1 - mx)), min(max(y, min(0.5, my)), max(0.5, 1 - my)); c, s = math.cos(math.radians(-r)) / z, math.sin(math.radians(-r)) / z; ox, oy = W / 2 + sx, H / 2 + sy
    im = im.transform((W, H), Image.AFFINE, (c, -s, x * W - c * ox + s * oy, s, c, y * H - s * ox - c * oy), Image.BICUBIC)
    if fr['wash']: im = Image.blend(im, Image.new('RGB', (W, H), fr['wash'][0]), fr['wash'][1])
    return im


def preview(id):
    F, pics, frames = build(id); d = f'{OUT}/{id}'; os.makedirs(d, exist_ok=True)
    p = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-pix_fmt', 'yuv420p', '-crf', '18', f'{d}/preview.mp4'], stdin=subprocess.PIPE); shown = []
    for i, fr in enumerate(frames):
        im = seen(pics[fr['pic']], fr); p.stdin.write(im.tobytes())
        if i % 3 == 0: shown.append((i, im.resize((384, 173))))
    p.stdin.close(); p.wait(); S = Image.new('RGB', (384 * 5, 173 * -(-len(shown) // 5)))
    for j, (i, im) in enumerate(shown): S.paste(im, (j % 5 * 384, j // 5 * 173)); ImageDraw.Draw(S).text((j % 5 * 384 + 4, j // 5 * 173 + 2), str(i), fill='white')
    S.save(f'{d}/sheet.png'); print(f'{id}: {len(frames)} frames, {len(pics)} drawings, {d}/preview.mp4 and sheet.png')


def pack(id):
    F, pics, frames = build(id); body, ends = b'', []
    for im in pics: b = io.BytesIO(); im.save(b, 'WEBP', quality=Q, method=6); body += b.getvalue(); ends.append(len(body))
    n = len(frames); a = [np.asarray(p.resize((96, 43)), np.float32) / 255 for p in pics]; lum, sat = [float(x.mean()) for x in a], [float((x.max(-1) - x.min(-1)).mean()) for x in a]; order = [fr['pic'] for fr in frames]; flash = {fr['pic'] for fr in frames if fr['ink']}; shot = np.cumsum([fr['cam'][6] for fr in frames])
    for f, p in enumerate(order):   # a picture that jumps in light, or loses its colour, from those just before and just after it in its shot: a cut, or light that grows, is no flash; an impact frame always is
        side = [[order[g] for g in range(max(0, f - 8), min(n, f + 9)) if shot[g] == shot[f] and order[g] != p and (g < f) == b] for b in (True, False)]; side = [q[-3:] if b else q[:3] for b, q in zip((True, False), side) if q]
        jump = [abs(lum[p] - np.median([lum[q] for q in x])) > 0.17 and np.sign(lum[p] - np.median([lum[q] for q in x])) for x in side]; grey = [np.median([sat[q] for q in x]) > 0.12 and sat[p] < np.median([sat[q] for q in x]) * 0.45 for x in side]
        if side and ((all(jump) and len(set(jump)) == 1) or all(grey)): flash.add(p)
    title, short, still = F['title'], F['short'], F['still']
    head = dict(id=id, name=F['name'], ref=F['ref'], verse=F['verse'], fps=FPS, length=n, w=W, h=H, ends=ends, map=order, cam=[fr['cam'] for fr in frames], wash=[fr['wash'] for fr in frames],
                cues=[list(c) for c in sorted(F['cues'])], foe=[fr['foe'] for fr in frames], flash=sorted(flash), title=list(title), short=short, still=still)
    h = json.dumps(head, separators=(',', ':'), ensure_ascii=False).encode(); os.makedirs(DEST, exist_ok=True)
    with open(f'{DEST}/{id}.ult', 'wb') as o: o.write(b'ULT1' + struct.pack('<I', len(h)) + h + body)
    print(f'{id}: {len(pics)} drawings over {n} frames, {(8 + len(h) + len(body)) / 1e6:.2f} MB, flashes {sorted(flash)}')


if __name__ == '__main__':
    for x in [x for x in sys.argv[1:] if not x.startswith('--')]:
        if '--pack' in sys.argv: pack(x)
        if '--preview' in sys.argv or '--pack' not in sys.argv: preview(x)
