"""The finisher's cut-ins: src/assets/ink-cutins.webp, one 512x160 strip a hero (Elior, Tirzah, Uri, Barak): the eyes from their
model sheets (refs/<hero>-model.webp), on a slant with an inked edge and the hero's light behind the eyes.
    python3 cutins.py [out.webp]"""
import os, sys
from PIL import Image, ImageDraw
HERE = os.path.dirname(os.path.abspath(__file__)); W, H = 512, 160
# Where the strip of eyes lies on each sheet: left, top, right; the height follows from the strip's shape.
CUTS = [('elior', 1402, 896, 2030), ('tirzah', 1424, 936, 2030), ('uri', 1414, 910, 2026), ('barak', 1326, 889, 1942)]
out = Image.new('RGBA', (W, H * 4))
for r, (hero, x0, y0, x1) in enumerate(CUTS):
    im = Image.open(f'{HERE}/refs/{hero}-model.webp').convert('RGB')
    im = im.crop((x0, y0, x1, y0 + (x1 - x0) * H // W)).resize((W * 2, H * 2), Image.LANCZOS)
    s = 60; m = Image.new('L', (W * 2, H * 2)); d = ImageDraw.Draw(m)
    quad = lambda p: [(s * 2 + p, p), (W * 2 - p, p), (W * 2 - s * 2 - p, H * 2 - p), (p, H * 2 - p)]
    cell = Image.new('RGBA', (W * 2, H * 2)); e = ImageDraw.Draw(cell); e.polygon(quad(2), fill=(12, 7, 18, 255)); e.polygon(quad(12), fill=(255, 246, 224, 255))
    d.polygon(quad(20), fill=255); cell.paste(im, (0, 0), m)
    out.paste(cell.resize((W, H), Image.LANCZOS), (0, r * H))
out.save(sys.argv[1] if len(sys.argv) > 1 else f'{HERE}/../../../src/assets/ink-cutins.webp', quality=86, method=6)
