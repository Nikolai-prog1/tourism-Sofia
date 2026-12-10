"""Контурът на сграда в собствена ос, в метри от footprint.at.

    python scripts/dev/plan.py arhitektura:29 [muzei:16=-11.8 ...]

Ключът е записът от тематичния слой. Без "=ъгъл" оста се изчислява от най-дългите ръбове,
а с него е зададена в градуси от изток, същото като AXIS в модела.
"""
import json, math, sys
from pathlib import Path
WEB = Path(__file__).resolve().parents[2] / 'web'
m = json.load(open(WEB / 'data/city/manifest.json', encoding='utf-8'))
# Мястото на записа по `sites` в layers.json, същото правило като web/js/sites.js.
SITES = {k: s for s in json.load(open(WEB / 'data/layers.json', encoding='utf-8')).get('sites', []) for k in s['features']}
def ref_of(key):
    s = SITES.get(key, {})
    if s.get('underground'): return None
    main = s.get('footprint') or (s['features'][0] if s else key)
    return m['refs'].get(main, m['refs'].get(key))
keys = sys.argv[1:]
R = 6378137
for key in keys:
    key, _, forced = key.partition('=')
    ref = ref_of(key)
    fp = m['footprints'].get(str(ref))
    if not fp: print(key, 'no footprint'); continue
    lon0, lat0 = fp['at']
    k = math.cos(math.radians(lat0))
    P = lambda p: ((p[0]-lon0)*math.pi/180*R*k, (p[1]-lat0)*math.pi/180*R)
    rings = [[P(p) for p in r] for r in fp['rings']]
    # главна ос: най-дългите ръбове, претеглено по mod 90
    sx = sy = 0
    for r in rings[:1]:
        for a, b in zip(r, r[1:]):
            dx, dy = b[0]-a[0], b[1]-a[1]; L = math.hypot(dx, dy); t = math.atan2(dy, dx)*4
            sx += L*math.cos(t); sy += L*math.sin(t)
    axis = float(forced) if forced else math.degrees(math.atan2(sy, sx)/4)
    print(f'== {key} ref {ref} h {fp.get("height")} at {fp["at"]} axis(deg from east) {axis:.1f} rings {len(rings)}')
    c, s = math.cos(math.radians(axis)), math.sin(math.radians(axis))
    for r in rings:
        pts = [(round(c*x+s*y,1), round(-s*x+c*y,1)) for x, y in r]
        xs=[p[0] for p in pts]; ys=[p[1] for p in pts]
        print(f'  bbox x {min(xs)}..{max(xs)} y {min(ys)}..{max(ys)} n={len(pts)}')
        print('  ', pts)
