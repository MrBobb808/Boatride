"""A painted move into the file the game plays: python3 pack.py <move>... Reads out/<move>/frames, writes
src/assets/ultimates/<move>.ult: "ULT1", the header's length, the header (JSON), then the pictures (WebP) end to end."""
import sys, os, io, json, struct, importlib
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, 'moves')]
import numpy as np
from PIL import Image
from make import OUT
DEST = os.path.join(HERE, '../../../src/assets/ultimates'); Q = 46
# The frame its name comes in on and which side is clear, where the short film begins, the one picture for reduced motion.
CARD = dict(sun=((96, 'left'), 62, 104), army=((90, 'left'), 58, 100), stars=((100, 'right'), 66, 108), arrow=((96, 'right'), 56, 106),
            seven=((92, 'left'), 60, 106), chariot=((94, 'left'), 58, 106), lightnings=((94, 'right'), 56, 106), thunder=((94, 'left'), 48, 106))


def pack(move):
    m = importlib.import_module(move + '_paint'); src = f'{OUT}/{move}/frames'; n = m.LENGTH; drawn = [f for f in range(n) if os.path.exists(f'{src}/{f:03d}.png')]
    want = [f for f in range(n) if f in m.DRAW]; assert drawn == want, f'{move}: frames missing {sorted(set(want) - set(drawn))[:9]}'
    body, ends, lum, look = b'', [], [], []
    for f in drawn:
        im = Image.open(f'{src}/{f:03d}.png').convert('RGB'); b = io.BytesIO(); im.save(b, 'WEBP', quality=Q, method=6); body += b.getvalue(); ends.append(len(body))
        a = np.asarray(im.resize((96, 43)), np.float32) / 255; lum.append(float(a.mean())); look.append(a)
    pic, at = [], -1
    for f in range(n): at = drawn.index(f) if f in drawn else at; pic.append(at)
    # A picture that jumps in light from those round it, or loses nearly all its colour for a frame or two: a flash.
    flash, sat = [], [float((a.max(-1) - a.min(-1)).mean()) for a in look]
    for i in range(len(drawn)):
        near = [j for j in range(max(0, i - 4), min(len(drawn), i + 5)) if abs(j - i) > 1]; l, s = float(np.median([lum[j] for j in near])), float(np.median([sat[j] for j in near]))
        if abs(lum[i] - l) > 0.17 or (s > 0.12 and sat[i] < s * 0.45) or lum[i] > 0.93: flash.append(i)
    foe = [None if not (s := m.foe(f)) else [round(s['x']), round(s['y']), round(s['h']), round(s.get('tilt', 0), 1), int(s.get('look') == 'lit'), s.get('rim', '#ff5a3a')] for f in range(n)]
    title, short, still = CARD[move]
    head = dict(id=move, name=m.NAME, ref=m.REF, verse=m.VERSE, fps=24, length=n, w=1152, h=520, ends=ends, map=pic, cues=[list(c) for c in sorted(m.CUES)], foe=foe, flash=flash, title=list(title), short=short, still=still)
    h = json.dumps(head, separators=(',', ':'), ensure_ascii=False).encode(); os.makedirs(DEST, exist_ok=True)
    with open(f'{DEST}/{move}.ult', 'wb') as o: o.write(b'ULT1' + struct.pack('<I', len(h)) + h + body)
    print(f'{move}: {len(drawn)} pictures, {(8 + len(h) + len(body)) / 1e6:.2f} MB, flashes at frames {[drawn[i] for i in flash]}')


if __name__ == '__main__': [pack(x) for x in sys.argv[1:]]
