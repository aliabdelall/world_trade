"""Collects pivots and parking offsets of every model into rigs.json. Models that are not finished yet get stand-in numbers."""
import json, os
H = os.path.dirname(os.path.abspath(__file__)); W = H+'/../../'; rd = lambda p: json.load(open(p)) if os.path.exists(p) else None
O = {'jet': {'park': {'engine': [0, 8, 0], 'fan': [0, 12, 0], 'pod': [0, 16, 0]}}, 'bike': {'park': {'ring': [0, 4, 0]}},
     'mech': {'height': 2.2, 'joints': {'neck': [0, 0, 1.98], 'shoulder': [.01, -.542, 1.795], 'elbow': [.035, -.617, 1.405], 'wrist': [-.10, -.607, 1.085], 'grip': [-.12, -.607, .99], 'hip': [.04, -.20, 1.02], 'knee': [-.02, -.225, .60], 'ankle': [.05, -.235, .14]}}}
for n in ['mech', 'city', 'vesper', 'bulwark', 'anvil', 'picket', 'kestrel', 'corsair', 'slip', 'gantry']:
    r = rd(f'{W}{n}/rig.json') or O.get(n, {}); p = rd(f'{W}{n}/park.json')
    if p: r['park'] = p
    if n == 'mech': r['park'] = {k: v for k, v in r['park'].items()}
    s = rd(f'{W}{n}/out/source.json')
    if s: r['made'] = {k: s[k] for k in ('parts', 'fasteners', 'tris') if k in s}
    O[n] = r
for n in ('jet', 'bike'):
    s = rd(f'{W}{n}/out/source.json'); O[n]['made'] = {k: s[k] for k in ('parts', 'fasteners', 'tris')}
json.dump(O, open(H+'/rigs.json', 'w'), indent=0); print({k: list(v) for k, v in O.items()})
