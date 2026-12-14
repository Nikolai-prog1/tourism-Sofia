"""Увеличен изрез със скала в пиксели на оригинала — за отчитане на точки за fit_camera.py.

    python3 -I grid.py photo.jpg out.jpg x0 y0 x1 y1 [scale=4] [step=10]
"""
import sys

from PIL import Image, ImageDraw

if len(sys.argv) < 7:
    print(__doc__)
    sys.exit(1)
src, out = sys.argv[1:3]
x0, y0, x1, y1 = map(int, sys.argv[3:7])
sc = int(sys.argv[7]) if len(sys.argv) > 7 else 4
step = int(sys.argv[8]) if len(sys.argv) > 8 else 10
im = Image.open(src).convert('RGB').crop((x0, y0, x1, y1))
im = im.resize(((x1 - x0) * sc, (y1 - y0) * sc), Image.LANCZOS)
d = ImageDraw.Draw(im)
for y in range((y0 // step + 1) * step, y1, step):
    Y = (y - y0) * sc
    d.line([(0, Y), (14, Y)], fill='red', width=1)
    d.line([(im.width - 14, Y), (im.width, Y)], fill='red', width=1)
    d.text((16, Y - 6), str(y), fill='red')
for x in range((x0 // step + 1) * step, x1, step):
    X = (x - x0) * sc
    d.line([(X, 0), (X, 10)], fill='blue', width=1)
    d.text((X - 8, 12), str(x), fill='blue')
im.save(out, quality=92)
print('записано', out)
