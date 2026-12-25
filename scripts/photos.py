"""Brings chosen photographs into the site: a small copy for cards, upright crops for the two openings, and the credits table.
Usage: python3 scripts/photos.py <folder with photos.json and the .webp files>"""
import json, os, sys
from PIL import Image
src, out, book = sys.argv[1], 'public/photos', 'src/photos.json'
old = json.load(open(book)); new = json.load(open(f'{src}/photos.json')); extra = json.load(open('scripts/photo-notes.json')) if os.path.exists('scripts/photo-notes.json') else {}
def put(name, im, q=80):
    im.save(f'{out}/{name}.webp', quality=q, method=6)
    s = im.copy(); s.thumbnail((640, 1200), Image.LANCZOS); s.save(f'{out}/s/{name}.webp', quality=76, method=6)
for n, p in new.items():
    im = Image.open(f'{src}/{n}.webp').convert('RGB'); put(n, im)
    old[n] = {'ar': p['title_ar'], 'en': p['title_en'], 'place': p['place'], 'author': p['author'], 'author_en': p.get('author_en') or p['author'], 'page': p['page'], 'licence': p['licence'], 'licence_url': p['licence_url'], 'w': im.width, 'h': im.height, **({'location': p['location']} if p.get('location') else {}), 'focus': p.get('focus', '50% 50%')}
    if n in ('hero', 'cover'):
        x = float(p.get('focus', '50% 50%').split('%')[0]) / 100; w = min(im.width, int(im.height * .62)); l = int(max(0, min(im.width - w, x * im.width - w / 2)))
        t = im.crop((l, 0, l + w, im.height)); put(f'{n}-tall', t); old[f'{n}-tall'] = {**old[n], 'w': t.width, 'h': t.height}
for n in list(old):
    if not os.path.exists(f'{out}/{n}.webp') or extra.get(n) == 'drop':
        old.pop(n); [os.path.exists(f) and os.remove(f) for f in (f'{out}/{n}.webp', f'{out}/s/{n}.webp')]; continue
    if not os.path.exists(f'{out}/s/{n}.webp'): im = Image.open(f'{out}/{n}.webp').convert('RGB'); im.thumbnail((640, 1200), Image.LANCZOS); im.save(f'{out}/s/{n}.webp', quality=76, method=6)
    if isinstance(extra.get(n), dict): old[n].update(extra[n])
old = {k: old[k] for k in [*new, *[x for x in old if x not in new]] if k in old}
json.dump(old, open(book, 'w'), ensure_ascii=False, indent=1)
