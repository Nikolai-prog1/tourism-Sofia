"""Почистване на фотограметричен модел: изрязва сградата по контур, маха земята и шума, намалява мрежата.

    python scripts/clean_scan.py SRC.glb OUT.glb --scan grucka --footprint fp.geojson [--buffer 1.0] [--cell 0.05] [--extend-edge 0:3]

Гръцката църква (навесът на входа излиза ~3,25 м пред фасадата, ръб 0 на контура):
    python scripts/clean_scan.py ../grucka_curkva/grucka_curkva.glb web/data/scans/grucka_curkva.glb \
        --scan grucka --footprint scripts/grucka_footprint.geojson --extend-edge 0:3 --trim-ground 3.25 0.35

SRC е оригиналът от RealityScan (POSITION + COLOR_0 + индекси, локални метри, Z нагоре).
Контурът (GeoJSON Polygon, lon/lat) се превежда в координатите на модела с anchor/yaw/scale от
web/data/scans.json, разширява се с --buffer метра (стрехи) и всичко извън него отпада.
После: клъстериране на върховете в клетки --cell м, махане на триъгълниците на земята
(всички върхове под --ground м) и на несвързаните парчета под --min-part от триъгълниците.
--trim-ground Z M изрязва останалата настилка под Z м, когато излиза извън проекцията
на запазената геометрия над тази височина. Буферът M пази цокъла и стъпалата.
"""
import argparse, json, math, struct
from pathlib import Path
import numpy as np

ap = argparse.ArgumentParser()
ap.add_argument('src'); ap.add_argument('out')
ap.add_argument('--scan', required=True); ap.add_argument('--footprint', required=True)
ap.add_argument('--buffer', type=float, default=1.0); ap.add_argument('--cell', type=float, default=0.05)
ap.add_argument('--ground', type=float, default=0.25); ap.add_argument('--min-part', type=float, default=0.01)
ap.add_argument('--extend-edge', action='append', default=[], metavar='I:M', help='избутва ръб I на контура навън с M метра (може няколко пъти)')
ap.add_argument('--trim-ground', type=float, nargs=2, metavar=('Z', 'M'),
                help='изрязва настилката под Z м извън проекцията на сградата с буфер M м')
a = ap.parse_args()
if a.trim_ground:
    level, margin = a.trim_ground
    if not math.isfinite(level) or not math.isfinite(margin) or margin < 0:
        ap.error('--trim-ground очаква крайна височина и неотрицателен краен буфер')

scan = next(s for s in json.load(open(Path(__file__).parents[1] / 'web/data/scans.json', encoding='utf8'))['scans'] if s['id'] == a.scan)
gj = json.load(open(a.footprint, encoding='utf8'))
ring = (gj['features'][0]['geometry'] if 'features' in gj else gj.get('geometry', gj))['coordinates'][0]
k = math.cos(math.radians(scan['lat']))
world = np.array([((lon - scan['lon']) * 111320 * k, (lat - scan['lat']) * 110574) for lon, lat in ring])
th = -math.radians(scan['yaw'])
R = np.array([[math.cos(th), -math.sin(th)], [math.sin(th), math.cos(th)]])
poly = world @ R.T / scan.get('scale', 1) + np.array(scan['anchor'])  # контурът в координатите на модела

# изнесени части извън контура (навес на входа, стълби): ръб i на контура се избутва навън с m метра
for spec in a.extend_edge:
    i, m = spec.split(':'); i, m = int(i), float(m)
    p0, p1 = poly[i].copy(), poly[i + 1].copy()
    t = (p1 - p0) / np.linalg.norm(p1 - p0); nrm = np.array([t[1], -t[0]])
    if nrm @ (p0 - poly[:-1].mean(0)) < 0: nrm = -nrm
    poly = np.insert(poly, i + 1, [p0 + nrm * m, p1 + nrm * m], axis=0)
    print(f'ръб {i} избутан навън с {m} м')

with open(a.src, 'rb') as f:
    f.read(12)
    cl, _ = struct.unpack('<II', f.read(8)); j = json.loads(f.read(cl))
    f.read(8); base = f.tell(); bv = j['bufferViews']
    def view(i, dt, cols):
        f.seek(base + bv[i]['byteOffset'])
        return np.fromfile(f, dtype=dt, count=bv[i]['byteLength'] // np.dtype(dt).itemsize).reshape(-1, cols)
    P = view(0, '<f4', 3); C = view(1, '<f4', 3); I = view(2, '<u4', 3)
print(f'вход: {len(P):,} върха, {len(I):,} триъгълника')

def near_poly(xy, poly, buf):
    x, y = xy[:, 0], xy[:, 1]
    inside = np.zeros(len(xy), bool); d2 = np.full(len(xy), np.inf)
    for (x1, y1), (x2, y2) in zip(poly[:-1], poly[1:]):
        inside ^= ((y1 > y) != (y2 > y)) & (x < (x2 - x1) * (y - y1) / (y2 - y1 + 1e-12) + x1)
        dx, dy = x2 - x1, y2 - y1
        t = np.clip(((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy), 0, 1)
        d2 = np.minimum(d2, (x - x1 - t * dx) ** 2 + (y - y1 - t * dy) ** 2)
    return inside | (d2 <= buf * buf)


def trim_ground(positions, triangles, level, margin, cell):
    used = np.unique(triangles)
    points = positions[used]
    xy = np.floor((points[:, :2] - points[:, :2].min(0)) / cell).astype(np.int64)
    above = xy[points[:, 2] >= level]
    if not len(above):
        raise ValueError(f'Няма запазена геометрия на или над {level:g} м')

    width, height = xy.max(0) + 1
    footprint = np.zeros((width, height), dtype=bool)
    footprint[above[:, 0], above[:, 1]] = True
    radius = math.ceil(margin / cell)
    padded = np.pad(footprint, radius)
    offsets = np.arange(-radius, radius + 1)
    disk = offsets[:, None] ** 2 + offsets ** 2 <= radius ** 2
    for x, y in np.argwhere(disk):
        footprint |= padded[x:x + width, y:y + height]

    protected = np.zeros(len(positions), dtype=bool)
    protected[used] = footprint[xy[:, 0], xy[:, 1]]
    low = (positions[triangles, 2] < level).all(1)
    return triangles[~low | protected[triangles].all(1)]


keep = near_poly(P[:, :2], poly, a.buffer)
I = I[keep[I].all(1)]
print(f'в контура +{a.buffer} м: {len(I):,} триъгълника')

# клъстериране на върховете
q = np.floor((P - P.min(0)) / a.cell).astype(np.int64)
dims = q.max(0) + 1
key = (q[:, 0] * dims[1] + q[:, 1]) * dims[2] + q[:, 2]
used = np.unique(I)
uk, inv_u = np.unique(key[used], return_inverse=True)
inv = np.full(len(P), -1, np.int64); inv[used] = inv_u
n = len(uk); cnt = np.bincount(inv_u, minlength=n).astype(np.float64)
NP = np.stack([np.bincount(inv_u, P[used, c], n) / cnt for c in range(3)], 1).astype(np.float32)
NC = np.stack([np.bincount(inv_u, C[used, c], n) / cnt for c in range(3)], 1)
T = inv[I]
T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]
_, first = np.unique(np.sort(T, 1), axis=0, return_index=True)
T = T[np.sort(first)]

# земята: триъгълници, чиито върхове са всички под --ground
T = T[~(NP[T, 2] < a.ground).all(1)]

# несвързаните парчета (листа, шум): union-find с прескачане на указатели
lab = np.arange(n)
edges = np.concatenate([T[:, [0, 1]], T[:, [1, 2]]])
while True:
    m = np.minimum(lab[edges[:, 0]], lab[edges[:, 1]])
    new = lab.copy(); np.minimum.at(new, edges[:, 0], m); np.minimum.at(new, edges[:, 1], m)
    new = new[new]
    if (new == lab).all(): break
    lab = new
tl = lab[T[:, 0]]
ids, sizes = np.unique(tl, return_counts=True)
big = ids[sizes >= a.min_part * len(T)]
print(f'части: {len(ids)}, остават {len(big)} (≥ {a.min_part:.1%} от триъгълниците)')
T = T[np.isin(tl, big)]

if a.trim_ground:
    before_trim = len(T)
    T = trim_ground(NP, T, level, margin, a.cell)
    print(f'настилка извън проекцията: махнати {before_trim - len(T):,} триъгълника')

used = np.unique(T)
remap = np.full(n, -1, np.int64); remap[used] = np.arange(len(used))
NP, NC, T = NP[used], NC[used], remap[T].astype(np.uint32)
print(f'изход: {len(NP):,} върха, {len(T):,} триъгълника, височина {NP[:, 2].max():.1f} м')

col = np.concatenate([np.clip(np.round(NC * 255), 0, 255).astype(np.uint8), np.full((len(NC), 1), 255, np.uint8)], 1)
blobs = [NP.tobytes(), col.tobytes(), T.reshape(-1).tobytes()]
offs, o = [], 0
for b in blobs: offs.append(o); o += (len(b) + 3) // 4 * 4
binbuf = b''.join(b + b'\0' * ((-len(b)) % 4) for b in blobs)
generator = f'clean_scan.py (контур +{a.buffer} м, клетка {a.cell} м)'
if a.trim_ground:
    generator += f' (под {level:g} м, буфер {margin:g} м)'
g = {
    'asset': {'version': '2.0', 'generator': f'{generator} от {j["asset"].get("generator", "")}'},
    'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0, 'name': a.scan}],
    'meshes': [{'primitives': [{'mode': 4, 'attributes': {'POSITION': 0, 'COLOR_0': 1}, 'indices': 2}]}],
    'buffers': [{'byteLength': len(binbuf)}],
    'bufferViews': [{'buffer': 0, 'byteOffset': offs[i], 'byteLength': len(blobs[i]), 'target': t} for i, t in enumerate((34962, 34962, 34963))],
    'accessors': [
        {'bufferView': 0, 'componentType': 5126, 'type': 'VEC3', 'count': len(NP), 'min': NP.min(0).tolist(), 'max': NP.max(0).tolist()},
        {'bufferView': 1, 'componentType': 5121, 'normalized': True, 'type': 'VEC4', 'count': len(NP)},
        {'bufferView': 2, 'componentType': 5125, 'type': 'SCALAR', 'count': T.size},
    ],
}
js = json.dumps(g, ensure_ascii=False, separators=(',', ':')).encode()
js += b' ' * ((-len(js)) % 4)
with open(a.out, 'wb') as f:
    f.write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(binbuf)))
    f.write(struct.pack('<II', len(js), 0x4E4F534A)); f.write(js)
    f.write(struct.pack('<II', len(binbuf), 0x004E4942)); f.write(binbuf)
np.save(a.out + '.pts.npy', NP)
print(f'записан {a.out}: {(28 + len(js) + len(binbuf)) / 1e6:.1f} MB')
