"""Възстановява камерата на снимка по точки с известни координати в оста на сградата.

    python3 -I fit_camera.py points.json cam.json

points.json:
{
  "W": 547, "H": 365,                      // размер на снимката в пиксели
  "p0": [-110, -10, 1.6, 0.0, 0.15, 0.0, 600],  // начално предположение [cx,cy,cz,yaw,pitch,roll,f]
  "fixed": [2, 5],                         // кои параметри не се менят (тук височина 1,6 м и roll 0)
  "obs": [                                 // точки: xyz в метри, uv в пиксели, use: "u", "v" или "uv"
    {"xyz": [-29.4, 24.4, 3], "uv": [112, 0], "use": "u"},   // вертикален ръб: важи само u
    {"xyz": [-36.8, 0, 0], "uv": [0, 325], "use": "v"}        // основа: важи само v
  ],
  "focal_scan": [560, 860, 50],            // по избор: фокус, фиксиран от-до-стъпка
  "heights": [{"name": "корниз", "x": -27.2, "y": 0, "v": 168}]  // по избор: височини за извеждане
}
Пише cam.json и печата RMS, остатъците и височините. При focal_scan печата и таблица:
ако RMS е почти същият, а височините се местят, фокусът не е определен от точките —
сравни с втора снимка или с пропорции (вж. references/photogrammetry.md).
"""
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from camera import height, lm, load, save  # noqa: E402

sys.stdout.reconfigure(encoding='utf-8')
if len(sys.argv) < 3:
    print(__doc__)
    sys.exit(1)
cfg = load(sys.argv[1])
W, H = cfg['W'], cfg['H']
MASK = {'u': (1, 0), 'v': (0, 1), 'uv': (1, 1)}
obs = [(o['xyz'], o['uv'], MASK[o.get('use', 'uv')]) for o in cfg['obs']]
fixed = tuple(cfg.get('fixed', [2, 5]))
free = 7 - len(fixed)
if sum(sum(m) for _, _, m in obs) < free:
    sys.exit(f'Точките дават по-малко уравнения от свободните параметри ({free}). Добави точки.')


def report(p, r):
    rms = float(np.sqrt((r ** 2).mean()))
    print('камера', np.round(p, 4).tolist(), 'RMS', round(rms, 2), 'px')
    far = float(np.hypot(p[0], p[1]))
    if far > 2000 or p[6] > 20 * max(W, H):
        print('ВНИМАНИЕ: камерата е много далеч или фокусът е огромен — решението е почти ортографско.')
    return rms


p, r = lm(cfg['p0'], obs, W, H, fixed=fixed)
rms = report(p, r)
print('остатъци', np.round(r, 1).tolist())
for h in cfg.get('heights', []):
    print(f"  {h['name']:30s} z = {height(p, (h['x'], h['y']), h['v'], W, H):6.2f}")
save(sys.argv[2], {'W': W, 'H': H, 'p': [float(x) for x in p], 'rms': rms})
print('записано', sys.argv[2])

if 'focal_scan' in cfg:
    a, b, step = cfg['focal_scan']
    print('\nфокус  RMS   ' + '  '.join(h['name'][:12] for h in cfg.get('heights', [])))
    for fv in np.arange(a, b + 1e-9, step):
        q0 = p.copy()
        q0[6] = fv
        q, rq = lm(q0, obs, W, H, fixed=tuple(set(fixed) | {6}))
        hs = '  '.join(f"{height(q, (h['x'], h['y']), h['v'], W, H):12.2f}" for h in cfg.get('heights', []))
        print(f'{fv:5.0f}  {np.sqrt((rq ** 2).mean()):5.2f}  {hs}')
