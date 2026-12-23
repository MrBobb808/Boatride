"""The finisher's cut-ins: src/assets/ink-cutins.webp, one 512x160 strip a hero (Elior, Tirzah, Uri, Barak), cut from the frames of
their films on a slant with an inked edge.
    python3 cutins.py <the films' out directory> [out.webp]"""
import glob, sys
from PIL import Image, ImageDraw
W, H = 512, 160
CUTS = [('sun', 14, 230, 84, 640), ('arrow', 41, 170, 132, 480), ('seven', 3, 316, 84, 384), ('lightnings', 13, 300, 92, 640)]
out = Image.new('RGBA', (W, H * 4))
for r, (film, f, x, y, w) in enumerate(CUTS):
    im = Image.open(sorted(glob.glob(f'{sys.argv[1]}/{film}/frames/*'))[f]).convert('RGB')
    im = im.crop((x, y, x + w, y + w * H // W)).resize((W * 2, H * 2), Image.LANCZOS)
    s = 60; m = Image.new('L', (W * 2, H * 2)); d = ImageDraw.Draw(m)
    quad = lambda p: [(s * 2 + p, p), (W * 2 - p, p), (W * 2 - s * 2 - p, H * 2 - p), (p, H * 2 - p)]
    cell = Image.new('RGBA', (W * 2, H * 2)); e = ImageDraw.Draw(cell); e.polygon(quad(2), fill=(12, 7, 18, 255)); e.polygon(quad(12), fill=(255, 246, 224, 255))
    d.polygon(quad(20), fill=255); cell.paste(im, (0, 0), m)
    out.paste(cell.resize((W, H), Image.LANCZOS), (0, r * H))
p = sys.argv[2] if len(sys.argv) > 2 else 'ink-cutins.webp'; out.save(p, quality=80, method=6)
