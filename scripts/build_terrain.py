"""Релефът на София и хоризонтът → web/data/terrain/<ниво>/<x>/<y>.webp.

    python scripts/build_terrain.py       # свалените плочки остават в out/terrain/

Плочките са от Mapterhorn (Copernicus GLO-30) и съдържат и покривите, които иначе се рисуват втори път под
3D сградите. Скриптът маха тесните върхове в града и изравнява земята под подножията. За това му трябва
ивица от осемте съседни плочки; правено в браузъра, то струваше 2–3 MB на посещение. Извън града сайтът
ползва плочките на Mapterhorn направо, затова тук стойностите извън него не се променят.

Кои плочки са готови, знае и web/js/terrain-tiles.js (ours); тестът му сверява двете. Известието, което
лицензът на Copernicus изисква, е в „Източници и лицензи“ на сайта.
"""
import argparse
import io
import math
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image

from safe_write import write_all

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "web/data/terrain"
RAW = ROOT / "out/terrain"
SOURCE = "https://tiles.mapterhorn.com/{}/{}/{}.webp"
UA = {"User-Agent": "sofia-tourism-map/1.0 (static site build script)"}

SIZE = 512
METRE = 256  # стойностите са в 1/256 м, както в Terrarium
ZERO = 32768 * METRE
EQUATOR = 40075016.6856
# запад, изток, юг, север: извън външната рамка релефът е непроменен, във вътрешната е изцяло изгладен
OUTER = (23.15, 23.52, 42.60, 42.78)
INNER = (23.18, 23.48, 42.62, 42.76)
ROOF = 80  # м; по-тесните върхове са покриви
BUMP = 2  # м естествена неравност, която остава
# Всичко под подножията става на котата на центъра. Склоновете над тях остават, само плавно свалени с разликата.
LEVEL, FOOTHILLS, KNEE = 550, 640, 25
STEP = METRE // 16  # 6 см; източникът е с точност половин метър, а по-дребното само тежи
# MapLibre държи една съвсем едра плочка за хоризонта. От нея се вижда само околността (запад, изток, юг, север).
HORIZON, AROUND, FAR_STEP = (5, 18, 11), (20.6, 26, 40.98, 45), 4 * METRE


def mercator(lon, lat):
    return (lon + 180) / 360, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2


def world(box):
    west, east, south, north = box
    (x0, y0), (x1, y1) = mercator(west, north), mercator(east, south)
    return x0, x1, y0, y1


def tiles():
    x0, x1, y0, y1 = world(OUTER)
    for z in range(7, 13):
        n = 2 ** z
        for x in range(int(x0 * n), int(x1 * n) + 1):
            for y in range(int(y0 * n), int(y1 * n) + 1):
                yield z, x, y


def raw(tile):
    path = RAW / "{}-{}-{}.webp".format(*tile)
    if not path.exists():
        with urllib.request.urlopen(urllib.request.Request(SOURCE.format(*tile), headers=UA), timeout=60) as answer:
            write_all({path: answer.read()})
    return path


def read(tile):
    rgb = np.asarray(Image.open(raw(tile)).convert("RGB")).astype(np.int64)
    return rgb[..., 0] * 65536 + rgb[..., 1] * 256 + rgb[..., 2]


def encode(values):
    rgb = np.stack([values >> 16, values >> 8 & 255, values & 255], -1).astype(np.uint8)
    out = io.BytesIO()
    Image.fromarray(rgb).save(out, "WEBP", lossless=True, quality=100, method=6)
    return out.getvalue()


def rounded(values, step=1):
    return (np.floor(values / step + 0.5) * step).astype(np.int64)


def slide(values, radius, pick):
    """Най-малкото или най-голямото в квадрат с такъв радиус."""
    for _ in range(2):
        out = values.copy()
        for shift in range(1, radius + 1):
            out[shift:] = pick(out[shift:], values[:-shift])
            out[:-shift] = pick(out[:-shift], values[shift:])
        values = out.T
    return values


def weight(z, x, y, size):
    """0 извън града, 1 в него и плавен преход между тях."""
    (ox0, ox1, oy0, oy1), (ix0, ix1, iy0, iy1) = world(OUTER), world(INNER)
    at = (np.arange(size) + 0.5) / size
    across, down = (x + at) / 2 ** z, (y + at) / 2 ** z
    side = np.minimum((across - ox0) / (ix0 - ox0), (ox1 - across) / (ox1 - ix1))
    end = np.minimum((down - oy0) / (iy0 - oy0), (oy1 - down) / (oy1 - iy1))
    t = np.clip(np.minimum(side[None, :], end[:, None]), 0, 1)
    return t * t * (3 - 2 * t)


def flatten(values):
    t = (values / METRE - 32768 - FOOTHILLS) / KNEE
    return rounded((LEVEL + KNEE * np.logaddexp(0, t)) * METRE) + ZERO


def smooth(around, z, x, y):
    """around: плочката и осемте ѝ съседни като 3 × 3 масива с височини."""
    size = around[1][1].shape[0]
    metres = EQUATOR * math.cos(math.radians(42.6965)) / (size * 2 ** z)
    radius = max(1, round(ROOF / metres))
    pad = 2 * radius
    values = np.block(around)[size - pad:2 * size + pad, size - pad:2 * size + pad]
    opened = slide(slide(values, radius, np.minimum), radius, np.maximum)[pad:-pad, pad:-pad]
    before, share = around[1][1], weight(z, x, y, size)
    ground = flatten(np.minimum(before, opened + BUMP * METRE))
    return np.where(share > 0, rounded(before + (ground - before) * share), before)


def horizon():
    z, x, y = HORIZON
    values = read(HORIZON)
    x0, x1, y0, y1 = (np.array(world(AROUND)) * 2 ** z - (x, x, y, y)) * SIZE
    at = np.arange(SIZE) + 0.5
    near = ((at > x0) & (at < x1))[None, :] & ((at > y0) & (at < y1))[:, None]
    # Най-ниското остава същото: от него и от най-високото MapLibre смята кои плочки са в изгледа.
    return rounded(np.where(near, values, values.min()), FAR_STEP)


def main():
    argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter).parse_args()
    ours = list(tiles())
    around = {(z, x + dx, y + dy) for z, x, y in ours for dx in (-1, 0, 1) for dy in (-1, 0, 1)} | {HORIZON}
    with ThreadPoolExecutor(6) as pool:
        list(pool.map(raw, around))
    ready = {HORIZON: horizon()}
    for z, x, y in ours:
        near = [[read((z, x + dx, y + dy)) for dx in (-1, 0, 1)] for dy in (-1, 0, 1)]
        ready[z, x, y] = rounded(smooth(near, z, x, y), STEP)
    with ThreadPoolExecutor() as pool:
        files = dict(zip((OUT / f"{z}/{x}/{y}.webp" for z, x, y in ready), pool.map(encode, ready.values())))
    write_all(files)
    print(f"{len(files)} плочки, {sum(map(len, files.values())) / 1024:.0f} KB")


if __name__ == "__main__":
    main()
