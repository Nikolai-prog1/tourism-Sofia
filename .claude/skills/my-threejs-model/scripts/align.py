"""Рендер от точката на снимката и пренасяне на снимката в кадъра на рендера.

    python3 -I align.py params cam.json --axis A --centre cx,cy
        → печата az,el,dist,z,fov за dev/model.html и shot.cjs
    python3 -I align.py warp cam.json --axis A --centre cx,cy render.png photo.jpg out/o
        → out/o_warp.jpg (снимката в кадъра на рендера), out/o_blend.jpg, out/o_side.jpg

--axis е AXIS на модела (градуси от изток). --centre е центърът на кутията на модела в
собствената ос — първите две числа на `centre` от inspect.mjs. Рендерът е 1200×720 (както shot.cjs); друг: --size WxH.
Рендерът е от точката на снимката, със същия наклон, но обърнат към центъра на модела (иначе
моделът може да е извън кадъра); хомографията на чисто завъртане ги изравнява точно.
"""
import math
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from camera import R, load, parse_xy, render_frame  # noqa: E402

sys.stdout.reconfigure(encoding='utf-8')
args = sys.argv[1:]
if len(args) < 2 or args[0] not in ('params', 'warp'):
    print(__doc__)
    sys.exit(1)


def option(name, default=None):
    if name in args:
        i = args.index(name)
        value = args[i + 1]
        del args[i:i + 2]
        return value
    if default is None:
        sys.exit(f'Липсва {name}')
    return default


mode, cam = args[0], load(args[1])
axis = math.radians(float(option('--axis')))
centre = parse_xy(option('--centre'))
WR, HR = map(int, option('--size', '1200x720').split('x'))
rest = args[2:]

cx, cy, cz = cam['p'][:3]
yaw_r, pitch_r, fr, zt = render_frame(cam, centre, WR, HR)
# Посоката в света: собствената ос е завъртяна на axis от изток; az е от север по часовника.
dlx, dly = cx - centre[0], cy - centre[1]
dwx = math.cos(axis) * dlx - math.sin(axis) * dly
dwy = math.sin(axis) * dlx + math.cos(axis) * dly
h = math.hypot(dlx, dly)
az = math.degrees(math.atan2(dwx, dwy)) % 360
el = -math.degrees(pitch_r)
dist = h / math.cos(pitch_r)
fov = 2 * math.degrees(math.atan(HR / 2 / fr))
if mode == 'params':
    print(f'{az:.3f},{el:.3f},{dist:.3f},{zt:.3f},{fov:.3f}')
    sys.exit()

from PIL import Image, ImageDraw  # noqa: E402

render, photo, out = rest[:3]
Wp, Hp = cam['W'], cam['H']
_, pitch, roll, f = cam['p'][3:]
Fr, Rr, Ur = R(yaw_r, pitch_r, 0)
Fp, Rp, Up = R(cam['p'][3], pitch, roll)


def to_photo(x, y):
    d = Fr * fr + Rr * (x - WR / 2) - Ur * (y - HR / 2)
    z = d @ Fp
    return (Wp / 2 + f * (d @ Rp) / z, Hp / 2 - f * (d @ Up) / z)


A, B = [], []
for (x, y) in [(0, 0), (WR, 0), (WR, HR), (0, HR)]:
    u, v = to_photo(x, y)
    A.append([x, y, 1, 0, 0, 0, -u * x, -u * y]); B.append(u)
    A.append([0, 0, 0, x, y, 1, -v * x, -v * y]); B.append(v)
coef = np.linalg.solve(np.array(A), np.array(B))
ren = Image.open(render).convert('RGB').resize((WR, HR))
ph = Image.open(photo).convert('RGB')
if ph.size != (Wp, Hp):
    sys.exit(f'Снимката е {ph.size}, а камерата е вписана за {Wp}×{Hp}. Ползвай същия размер.')
warp = ph.transform((WR, HR), Image.PERSPECTIVE, tuple(coef), Image.BICUBIC, fillcolor=(255, 255, 255))
blend = Image.blend(ren, warp, 0.5)
side = Image.new('RGB', (WR * 2, HR), 'white')
side.paste(ren, (0, 0))
side.paste(warp, (WR, 0))
for im in (blend, side):
    d = ImageDraw.Draw(im)
    for y in range(0, HR, 30):
        d.line([(0, y), (im.width, y)], fill=(220, 30, 30), width=1)
os.makedirs(os.path.dirname(out) or '.', exist_ok=True)
blend.save(out + '_blend.jpg', quality=88)
side.save(out + '_side.jpg', quality=88)
warp.save(out + '_warp.jpg', quality=90)
print('записано', out + '_warp.jpg', out + '_blend.jpg', out + '_side.jpg')
