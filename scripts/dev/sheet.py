"""Лист със снимки за сравнение при моделиране.

    python scripts/dev/sheet.py "object-photos/Забележителни сгради/<обект>" out.jpg [0,2,3]
"""
import sys, glob, os
from PIL import Image
src, out = sys.argv[1], sys.argv[2]
files = [f for f in sorted(glob.glob(os.path.join(src, '*'))) if f.lower().endswith(('.jpg', '.jpeg', '.png', '.webp'))]
pick = [int(x) for x in sys.argv[3].split(',')] if len(sys.argv) > 3 else range(len(files))
ims = [Image.open(files[i]).convert('RGB') for i in pick if i < len(files)]
W, H = 760, 520
cols = 2
rows = (len(ims) + cols - 1) // cols
sheet = Image.new('RGB', (W * cols, H * rows), 'white')
for i, im in enumerate(ims):
    im.thumbnail((W - 6, H - 6))
    sheet.paste(im, ((i % cols) * W + 3, (i // cols) * H + 3))
sheet.save(out, quality=85)
print(len(ims), sheet.size)
