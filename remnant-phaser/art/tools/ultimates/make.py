"""One move from its script to its film: python3 make.py <move> [every nth | a,b,c] [--paint] [--sheet cols]
Plays it in Blender, inks the pictures as they come, paints them, and leaves out/<move>/{frames,sheet.png,preview.mp4}."""
import sys, os, json, time, glob, subprocess, importlib, shutil
from concurrent.futures import ProcessPoolExecutor
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, 'moves')]
import numpy as np
from PIL import Image
OUT = os.environ.get('ULT_OUT', '/tmp/claude-0/s/382653861705/scratchpad/ult/out'); BL = os.environ.get('BLENDER', os.path.expanduser('~/tools/blender-4.5.16-linux-x64/blender'))


def inked(args):
    move, path = args
    import ink
    P = ink.read(path); say = json.load(open(path[:-4] + '.json'))['say']; m = importlib.import_module(move + '_paint'); look = dict(getattr(m, 'INK', {})); look.update(say.get('ink', {}))
    x = ink.half(ink.cel(P, **look)); np.save(path[:-4] + '.npy', (x.clip(0, 1) * 255).astype(np.uint8)); os.remove(path); return path


def painted(args):
    move, d, f = args
    import fx
    fx.DIR = d; m = importlib.import_module(move + '_paint'); layers, meta = {}, None
    for j in sorted(glob.glob(f'{d}/{f:03d}.*.json')):
        n = os.path.basename(j).split('.')[1]; meta = meta or json.load(open(j)); layers[n] = np.load(j[:-5] + '.npy')
        if n == 'team': meta = json.load(open(j))
    im = m.paint(f, layers, fx.Cam(meta) if meta else None, (meta or {}).get('say', {})); im.convert('RGB').save(f'{d}/../frames/{f:03d}.png')
    if hasattr(m, 'foe'): P = fx.Page(); P.put(np.asarray(im.convert('RGBA'))); fx.standin(P, m.foe(f)); im = P.pil()
    os.makedirs(f'{d}/../seen', exist_ok=True); im.convert('RGB').save(f'{d}/../seen/{f:03d}.png'); return f


def main():
    a = [x for x in sys.argv[1:] if not x.startswith('--')]; move = a[0]; nth = a[1] if len(a) > 1 else '1'; root = f'{OUT}/{move}'; d = root + '/layers'; t = time.time()
    paint = importlib.import_module(move + '_paint'); os.makedirs(d, exist_ok=True); os.makedirs(root + '/frames', exist_ok=True)
    n = paint.LENGTH; want = sorted(int(x) for x in nth.split(',')) if ',' in nth else list(range(0, n, int(nth)))
    if nth == '1' and hasattr(paint, 'DRAW'): want = [f for f in want if f in paint.DRAW]
    with ProcessPoolExecutor(3) as ex:
        if '--paint' not in sys.argv:
            for f in glob.glob(d + '/*'):
                b = os.path.basename(f)
                if b == 'done' or nth == '1' or int(b[:3]) in want or int(b[:3]) >= n: os.remove(f)
            log = open(root + '/blender.log', 'w'); p = subprocess.Popen([BL, '-b', '--factory-startup', '-P', HERE + '/play.py', '--', move, d, ','.join(map(str, want))], stdout=log, stderr=subprocess.STDOUT); seen, jobs = set(), []
            while True:
                over = p.poll() is not None
                for x in sorted(glob.glob(d + '/*.exr')):
                    if x not in seen and '.part.' not in x: seen.add(x); jobs.append(ex.submit(inked, (move, x)))
                if over: break
                time.sleep(0.1)
            [j.result() for j in jobs]
            if not os.path.exists(d + '/done'): print(open(root + '/blender.log').read()[-2500:]); sys.exit('Blender stopped')
            print('played and inked in', round(time.time() - t, 1))
        for f in glob.glob(root + '/frames/*'):
            if nth == '1': os.remove(f)
        list(ex.map(painted, [(move, d, f) for f in want]))
    print('painted at', round(time.time() - t, 1)); cols = int(sys.argv[sys.argv.index('--sheet') + 1]) if '--sheet' in sys.argv else 4
    w, h = 480, 217; rows = -(-len(want) // cols); S = Image.new('RGB', (w * cols, h * rows))
    from PIL import ImageDraw
    for i, f in enumerate(want): S.paste(Image.open(f'{root}/seen/{f:03d}.png').resize((w, h), Image.LANCZOS), (i % cols * w, i // cols * h)); ImageDraw.Draw(S).text((i % cols * w + 4, i // cols * h + 2), str(f), fill=(255, 255, 255))
    S.save(root + '/sheet.png')
    if nth == '1':
        seq = open(root + '/seq.txt', 'w'); last = want[0]
        for f in range(n): last = f if f in want else last; seq.write(f"file 'seen/{last:03d}.png'\nduration {1 / 24}\n")
        seq.close(); subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', root + '/seq.txt', '-r', '24', '-pix_fmt', 'yuv420p', '-crf', '17', root + '/preview.mp4'], check=True)


if __name__ == '__main__': main()
