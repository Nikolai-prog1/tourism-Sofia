"""Увеличени съседни изрези: рендер вляво, пренесената снимка (*_warp.jpg) вдясно, с мрежа.

    python3 -I zpair.py render.png o_warp.jpg out.jpg x0 y0 x1 y1 [scale=2]

Изходът трябва да има разширение .jpg или .png. Хоризонталните линии са през 10 px (20 при
висок изрез), с номер на всеки 50 px — по тях сравняваш височините на корнизи и върхове.
"""
import sys

from PIL import Image, ImageDraw

if len(sys.argv) < 8:
    print(__doc__)
    sys.exit(1)
r, w, out = sys.argv[1:4]
x0, y0, x1, y1 = map(int, sys.argv[4:8])
k = float(sys.argv[8]) if len(sys.argv) > 8 else 2
Rn = Image.open(r).convert('RGB')
Wp = Image.open(w).convert('RGB').resize(Rn.size)
sz = (int((x1 - x0) * k), int((y1 - y0) * k))
a = Rn.crop((x0, y0, x1, y1)).resize(sz)
b = Wp.crop((x0, y0, x1, y1)).resize(sz)
S = Image.new('RGB', (sz[0] * 2 + 6, sz[1]), 'white')
S.paste(a, (0, 0))
S.paste(b, (sz[0] + 6, 0))
d = ImageDraw.Draw(S)
step = 10 if (y1 - y0) <= 200 else 20
for y in range(y0 - y0 % step + step, y1, step):
    yy = int((y - y0) * k)
    d.line([(0, yy), (S.width, yy)], fill=(230, 40, 40) if y % 50 == 0 else (240, 170, 170), width=1)
    if y % 50 == 0:
        d.text((2, yy + 1), str(y), fill=(200, 0, 0))
S.save(out, quality=90)
print('записано', out)
