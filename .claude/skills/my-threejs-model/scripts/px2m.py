"""Пиксел → метри в равнина на фасада, и обратно.

    python3 -I px2m.py cam.json x=-27.2 u,v [u,v ...]     точка в равнината x = -27.2
    python3 -I px2m.py cam.json y=0 u,v ...               точка в равнината y = 0
    python3 -I px2m.py cam.json z=22.4 u,v ...            точка в хоризонталната равнина z = 22.4
    python3 -I px2m.py cam.json proj x,y,z ...            къде е точка на снимката

По подразбиране пикселите са от снимката. С --centre cx,cy [--size 1200x720] са от рендера
(или от *_warp.jpg) на align.py — същата камера, насочена към центъра на модела.
"""
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from camera import R, load, parse_xy, render_frame  # noqa: E402

sys.stdout.reconfigure(encoding='utf-8')
args = sys.argv[1:]
if len(args) < 3:
    print(__doc__)
    sys.exit(1)
cam = load(args.pop(0))
size = '1200x720'
if '--size' in args:
    i = args.index('--size'); size = args[i + 1]; del args[i:i + 2]
C = np.array(cam['p'][:3])
if '--centre' in args:
    i = args.index('--centre'); centre = parse_xy(args[i + 1]); del args[i:i + 2]
    W, H = map(int, size.split('x'))
    yaw, pitch, f, _ = render_frame(cam, centre, W, H)
    F, Rt, U = R(yaw, pitch, 0)
else:
    W, H = cam['W'], cam['H']
    F, Rt, U = R(*cam['p'][3:6])
    f = cam['p'][6]

if args[0] == 'proj':
    for s in args[1:]:
        d = np.array(parse_xy(s)) - C
        z = d @ F
        print(s, '->', round(W / 2 + f * (d @ Rt) / z, 1), round(H / 2 - f * (d @ U) / z, 1))
    sys.exit()
plane, value = args[0].split('=')
k = 'xyz'.index(plane)
value = float(value)
for s in args[1:]:
    u, v = parse_xy(s)
    D = F * f + Rt * (u - W / 2) - U * (v - H / 2)
    t = (value - C[k]) / D[k]
    P = C + t * D
    print(s, '->', ' '.join(f'{c:.2f}' for c in P))
