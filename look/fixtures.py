"""Offline stand-in for the Wikipedia APIs, built from the raw dump, for headless screenshots."""
import json, random, re, unicodedata, zlib, glob, os
from urllib.parse import urlparse, parse_qs

RAW = '/home/claude/lexika/raw'
meta = json.load(open(f'{RAW}/lexika-meta.json'))['meta']
IMG = {}
for f in sorted(glob.glob(f'{RAW}/lexika-img-*.json')):
    b = f[:-5] + '.bin'
    for t, off, ln, w, h in json.load(open(f)):
        IMG[t] = (b, off, ln)
def pid(t): return zlib.crc32(t.encode()) & 0x7fffffff
TITLES = [t for t, m in meta.items() if not m.get('dis') and t in IMG]
BYID = {pid(t): t for t in TITLES}
def key(url):
    p = urlparse(url).path
    return re.sub(r'/\d+px-', '/px-', p)
BYTHUMB = {key(meta[t]['th']): t for t in TITLES if meta[t].get('th')}
def norm(s): return ''.join(c for c in unicodedata.normalize('NFD', s.lower()) if unicodedata.category(c) != 'Mn')

def page(t, i=None):
    m = meta[t]
    p = {'pageid': pid(t), 'ns': 0, 'title': t, 'description': m['d'], 'extract': m['x'],
         'thumbnail': {'source': m['th'], 'width': m['tw'], 'height': m['thh']},
         'pageviews': {'2026-10-15': m['pv'] // 2, '2026-11-15': m['pv'] - m['pv'] // 2}}
    if i is not None: p['index'] = i + 1
    return p

def api(url):
    q = {k: v[0] for k, v in parse_qs(urlparse(url).query).items()}
    if q.get('generator') == 'random':
        ts = random.sample(TITLES, 20)
    elif q.get('generator') == 'search':
        if 'hastemplate' in q.get('gsrsearch', ''):
            return {'query': {'pages': [page(t, i) for i, t in enumerate(random.sample(TITLES, 20))]}}
        n = norm(q.get('gsrsearch', ''))
        ts = sorted([t for t in TITLES if n in norm(t)], key=lambda t: -meta[t]['pv'])[:24]
        return {'query': {'pages': [page(t, i) for i, t in enumerate(ts)]}}
    elif 'titles' in q:
        ts = [t for t in q['titles'].split('|') if t in meta and t in IMG]
    elif 'pageids' in q:
        ts = [BYID[int(x)] for x in q['pageids'].split('|') if int(x) in BYID]
    else:
        ts = []
    return {'query': {'pages': [page(t) for t in ts]}}

def top():
    ts = sorted(TITLES, key=lambda t: -meta[t]['pv'])[:1000]
    return {'items': [{'articles': [{'article': t.replace(' ', '_'), 'views': meta[t]['pv']} for t in ts]}]}

def image(url):
    t = BYTHUMB.get(key(url))
    if not t: return None
    b, off, ln = IMG[t]
    with open(b, 'rb') as f:
        f.seek(off); data = f.read(ln)
    ct = 'image/webp' if data[8:12] == b'WEBP' else 'image/png' if data[:4] == b'\x89PNG' else 'image/jpeg'
    return data, ct

def install(page_or_ctx, delay_ms=0):
    def handle(route):
        u = route.request.url
        h = urlparse(u).hostname or ''
        cors = {'Access-Control-Allow-Origin': '*'}
        if h == 'fr.wikipedia.org' and '/w/api.php' in u:
            return route.fulfill(status=200, headers=cors, content_type='application/json', body=json.dumps(api(u)))
        if h == 'wikimedia.org' and '/pageviews/top/' in u:
            return route.fulfill(status=200, headers=cors, content_type='application/json', body=json.dumps(top()))
        if h.endswith('wikimedia.org'):
            r = image(u)
            if r: return route.fulfill(status=200, headers={**cors, 'Cache-Control': 'max-age=3600'}, content_type=r[1], body=r[0])
            return route.fulfill(status=404, headers=cors, body='')
        if h in ('127.0.0.1', 'localhost'):
            return route.continue_()
        return route.abort()
    page_or_ctx.route('**/*', handle)
