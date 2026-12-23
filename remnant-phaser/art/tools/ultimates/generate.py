"""Draws the films' pictures with OpenAI's image model: python3 generate.py <name>... Each name is a
sheet of a film (films/<id>.py: <id>-1, <id>-2...) or a hero's model sheet (drawings.py). The key is never here: the session's network adds it. Every call's cost is kept in
$ULT_RAW/spent.jsonl, and nothing is asked for past the limit ($ULT_LIMIT, dollars)."""
import sys, os, io, json, time, base64
from concurrent.futures import ThreadPoolExecutor
import requests
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, 'films')]
RAW = os.environ.get('ULT_RAW', '/tmp/claude-0/s/382653861705/scratchpad/ult/raw'); LIMIT = float(os.environ.get('ULT_LIMIT', 15)); MODEL = 'gpt-image-2.6-sunburst'
RATE = dict(text=5e-6, image=8e-6, out=30e-6)   # dollars a token


def spent(): return sum(json.loads(x)['cost'] for x in open(f'{RAW}/spent.jsonl')) if os.path.exists(f'{RAW}/spent.jsonl') else 0.0


def draw(name):
    import drawings, importlib
    d = drawings.ALL[name] if name in drawings.ALL else importlib.import_module(name.rsplit('-', 1)[0]).DRAW[name]
    if spent() > LIMIT: return f'{name}: not asked for, the limit is reached'
    form = dict(model=MODEL, prompt=d['prompt'], size=d.get('size', '1536x1024'), quality=d.get('quality', 'high'), background=d.get('background', 'auto'), output_format='png'); t = time.time()
    refs = [next(p for p in (r, f'{HERE}/refs/{r}.webp', f'{RAW}/{r}.png') if os.path.exists(p)) for r in d.get('refs', [])]; head = {'Authorization': 'Bearer proxy-injected'}
    if refs:
        files = []
        for r in refs: b = io.BytesIO(); Image.open(r).convert('RGBA').save(b, 'PNG'); files.append(('image[]', (os.path.basename(r).rsplit('.', 1)[0] + '.png', b.getvalue(), 'image/png')))
        a = requests.post('https://api.openai.com/v1/images/edits', headers=head, data=form, files=files, timeout=600)
    else: a = requests.post('https://api.openai.com/v1/images/generations', headers=head, json=form, timeout=600)
    if a.status_code != 200: return f'{name}: {a.status_code} {a.text[:600]}'
    j = a.json(); u = j.get('usage', {}); i = u.get('input_tokens_details', {}); cost = i.get('text_tokens', 0) * RATE['text'] + i.get('image_tokens', 0) * RATE['image'] + u.get('output_tokens', 0) * RATE['out']
    if os.path.exists(f'{RAW}/{name}.png'): os.replace(f'{RAW}/{name}.png', f'{RAW}/{name}.was{int(time.time())}.png')
    open(f'{RAW}/{name}.png', 'wb').write(base64.b64decode(j['data'][0]['b64_json']))
    with open(f'{RAW}/spent.jsonl', 'a') as o: o.write(json.dumps(dict(name=name, cost=round(cost, 4), usage=u)) + '\n')
    return f'{name}: ${cost:.3f} in {time.time() - t:.0f} s'


if __name__ == '__main__':
    os.makedirs(RAW, exist_ok=True)
    with ThreadPoolExecutor(4) as ex:
        for r in ex.map(draw, sys.argv[1:]): print(r, flush=True)
    print(f'spent so far: ${spent():.2f}')
