import json, random, sys, time
sys.path.insert(0, 'look')
from fixtures import meta, TITLES, pid
TH = [0, 900, 6000, 30000, 120000, 400000]
def rar(v): return max(i for i, t in enumerate(TH) if v >= t)
random.seed(4)
by = {r: [] for r in range(6)}
for t in TITLES: by[rar(meta[t]['pv'])].append(t)
print({r: len(v) for r, v in by.items()})
want = {0: 120, 1: 90, 2: 60, 3: 30, 4: 12, 5: 6}
now = int(time.time() * 1000)
col = {}
for r, n in want.items():
    for i, t in enumerate(random.sample(by[r], min(n, len(by[r])))):
        col[pid(t)] = {'n': random.choice([1, 1, 1, 2, 3]), 'shiny': 1 if (r >= 2 and random.random() < .12) else 0, 'firstAt': now - random.randint(0, 900000000), 'locked': False, 'fav': False, 'folder': ''}
ids = list(col)
save = {'v': 3, 'name': 'Camille', 'created': now - 3 * 86400000, 'coins': 4200, 'reserve': {'n': 6, 'at': now - 300000}, 'col': col, 'folders': ['Sciences', 'Voyages'],
        'vitrine': [pid(t) for t in random.sample(by[5], 2) + random.sample(by[4], 2) if pid(t) in col][:4] or ids[:4],
        'st': {'packs': 64, 'cards': 330, 'byR': [180, 80, 40, 20, 8, 2], 'recycled': 40, 'forged': 1, 'shiny': 6, 'bids': 2, 'won': 1, 'sold': 0, 'searches': 3, 'daily': 2},
        'missions': {'0-0': 1, '0-1': 1, '0-2': 1, '1-0': 1}, 'milestones': {}, 'ach': {}, 'daily': {'day': '', 'streak': 2}, 'pity': {'sr': 2, 'l': 30}, 'notes': [],
        'market': {'auctions': [], 'listings': [], 'seq': 0, 'sales': {}}, 'settings': {'reduceMotion': False}}
save['vitrine'] = [i for i in ids if col[i]['n']][:0] + [pid(t) for t in by[5] if pid(t) in col][:2] + [pid(t) for t in by[4] if pid(t) in col][:2] + [pid(t) for t in by[3] if pid(t) in col][:1]
json.dump(save, open('look/seed.json', 'w'))
