"""Подготвя данните за процедурните фасади от архивите на КАИС.

    python scripts/build_procedural.py "папка с архивите" [--only "Средец" "Младост"]

За всяка сграда записва контура, височината, етажността, типа и вида на всяка стена:
калкан до съседна сграда (с височината на съседа), към улица или площад, свободна страна
или вътрешен двор. Плочките са JSON по z15 в web/data/city/procedural/. Форматът е описан
в web/data/city/procedural/FORMAT.md. Работи с Python от QGIS (GDAL, Shapely, pyproj).
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import os
import shutil
import time
import uuid
import zipfile
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np
import shapely
from osgeo import gdal
from pyproj import CRS, Transformer
from shapely import STRtree
from shapely.geometry import LineString, Point, Polygon
from shapely.geometry.polygon import orient

from build_data import OUT, height_of

FORMAT = 1
ZOOM = 15
UNDERGROUND_CADASTRE = {"68134.405.115.1"}  # същото изключение като в build_city.py
SIMPLIFY = 0.25      # м, опростяване на контура преди разделянето на стените
PARTY_GAP = 0.6      # м, до толкова разстояние съседният контур се смята за долепен
MIN_PIECE = 0.5      # м, по-къси участъци се сливат със съседния
PROBE = (2.5, 7.0)   # м, пробни точки навън от стената за улица или площад

# Имоти, към които стената е „лице“: улици, площади, пътища, паркове.
PUBLIC_USE = {
    "2100", "2110", "2120", "2130", "2140", "2150", "2160", "2200", "2210", "2220",
    "2240", "2310", "1300",
}
COMPLEX_USE = "1030"  # комплексно застрояване: панелните жилищни комплекси


def archives(source, name, only):
    found = sorted(source.rglob(name))
    if only:
        found = [a for a in found if any(o.casefold() in str(a.parent).casefold() for o in only)]
    if not found:
        raise ValueError(f"В {source} няма архиви {name}")
    return found


def read_layer(archive):
    with zipfile.ZipFile(archive) as z:
        member, = [n for n in z.namelist() if n.lower().endswith(".shp")]
    dataset = gdal.OpenEx(f"/vsizip/{{{archive.resolve().as_posix()}}}/{member}", gdal.OF_VECTOR)
    layer = dataset.GetLayer(0)
    crs = CRS.from_wkt(layer.GetSpatialRef().ExportToWkt())
    names = [layer.schema[i].GetNameRef() for i in range(len(layer.schema))]
    rows = []
    for feature in layer:
        geometry = feature.GetGeometryRef()
        if geometry is None:
            continue
        geom = shapely.force_2d(shapely.from_wkb(bytes(geometry.ExportToWkb())))
        if not geom.is_valid:
            geom = shapely.make_valid(geom)
        rows.append(({n: feature.GetField(n) for n in names}, geom))
    return crs, rows


def polygons(geometry):
    if geometry.geom_type == "Polygon":
        return [geometry]
    return [p for child in getattr(geometry, "geoms", ()) for p in polygons(child)]


def read_buildings(source, only):
    found = archives(source, "сгради.zip", only)
    out, seen, common = [], set(), None
    for archive in found:
        crs, rows = read_layer(archive)
        if common is not None and not crs.equals(common):
            raise ValueError(f"Различна координатна система в {archive}")
        common = crs
        for rec, geom in rows:
            key = rec.get("cadnum")
            if key and key in seen:
                continue
            parts = [p for p in polygons(geom) if not p.is_empty and p.area > 0]
            if not parts:
                continue
            if key:
                seen.add(key)
            out.append((rec, parts))
    print(f"КАИС: {len(out):,} сгради от {len(found)} архива", flush=True)
    return out, common


def read_parcels(source, only):
    found = archives(source, "поземлени имоти.zip", only)
    public, use_of = [], {}
    for archive in found:
        _, rows = read_layer(archive)
        for rec, geom in rows:
            use = str(rec.get("usecode") or "")
            if rec.get("cadnum"):
                use_of[rec["cadnum"]] = use
            if use in PUBLIC_USE:
                public.extend(p for p in polygons(geom) if p.area > 0)
    print(f"Имоти: {len(use_of):,}, от тях към улица, площад или парк: {len(public):,}", flush=True)
    return public, use_of


def building_class(rec, floors, parcel_use, party_share, rect, depth, length, area):
    use = (rec.get("functype") or "").casefold()
    residential = "жилищна" in use or "обитаване" in use
    if "гараж" in use or "допълващото" in use or area < 25:
        return "annex"
    if any(k in use for k in ("производствена", "промишлена", "складова", "склад", "хангар", "енергопроизводство")):
        return "industrial"
    if "еднофамилна" in use or (residential and floors <= 2):
        return "house"
    if residential:
        # Панелните пластини често са на изместени секции, затова гледаме средната дълбочина
        # (площ / дължина) и издължеността, а не правоъгълността.
        mean_depth = area / length if length else 0
        slab = 8 <= mean_depth <= 16 and length >= 30 and length >= 2.5 * mean_depth and party_share < 0.2
        if floors >= 5 and (parcel_use == COMPLEX_USE or slab):
            return "panel"
        if party_share >= 0.15 and floors <= 8:
            return "urban"
        return "block"
    if any(k in use for k in ("административна", "хотел", "търговия", "делова", "смесено")):
        return "office"
    if use:
        return "civic"
    return "neutral"


def ring_pieces(ring, intervals):
    """Разделя затворения контур в точките, където започва или свършва калкан.

    intervals: [(от, до, височина)] като разстояние по контура.
    Връща [(начало, край, височина на калкана или 0)] за всеки участък."""
    total = ring.length
    coords = list(ring.coords)
    marks = [0.0]
    for a, b in zip(coords, coords[1:]):
        marks.append(marks[-1] + math.dist(a, b))
    cuts = sorted(set(marks[:-1]) | {x for a, b, _ in intervals for x in (a, b) if 0 < x < total})
    merged = []
    for c in cuts:
        if not merged or c - merged[-1] >= MIN_PIECE or c in marks:
            merged.append(c)
    merged.append(total)
    out = []
    for a, b in zip(merged, merged[1:]):
        if b - a < 1e-6:
            continue
        mid = (a + b) / 2
        blind = max((h for s, e, h in intervals if s <= mid <= e), default=0)
        out.append((a, b, blind))
    return out


def party_intervals(ring, me, neighbours):
    total = ring.length
    found = []
    for nb, height in neighbours:
        shared = ring.intersection(nb.buffer(PARTY_GAP, quad_segs=2))
        for line in getattr(shared, "geoms", [shared]):
            if line.is_empty or line.geom_type != "LineString" or line.length < MIN_PIECE:
                continue
            a = ring.project(Point(line.coords[0]))
            b = ring.project(Point(line.coords[-1]))
            if b < a and abs((total - a + b) - line.length) < abs((a - b) - line.length):
                found += [(a, total, height), (0.0, b, height)]
            else:
                found.append((min(a, b), max(a, b), height))
    return found


def tile_of(lon, lat):
    n = 2 ** ZOOM
    return (math.floor(n * (lon + 180) / 360),
            math.floor(n * (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2))


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("source", type=Path, help="папка с архивите на КАИС (сгради.zip и поземлени имоти.zip)")
    parser.add_argument("--only", nargs="*", help="само районите, чието име съдържа тези думи (за проба)")
    parser.add_argument("--out", type=Path, default=OUT / "city" / "procedural")
    args = parser.parse_args()
    gdal.UseExceptions()

    buildings, crs = read_buildings(args.source, args.only)
    public, use_of = read_parcels(args.source, args.only)
    to_ll = Transformer.from_crs(crs, 4326, always_xy=True)
    from_ll = Transformer.from_crs(4326, crs, always_xy=True)

    # Части на сградите като отделни контури, с височината както в кадастралните плочки.
    parts, meta = [], []
    for rec, polys in buildings:
        if rec.get("cadnum") in UNDERGROUND_CADASTRE:
            continue
        info = height_of(rec)
        for k, poly in enumerate(polys):
            poly = orient(poly.simplify(SIMPLIFY, preserve_topology=True), sign=1.0)
            if poly.is_empty or poly.area < 4:
                continue
            parts.append(poly)
            meta.append((rec, k, info))
    tree = STRtree(parts)
    public_tree = STRtree(public)
    print(f"Контури за обработка: {len(parts):,}", flush=True)

    # Връзка към подробните модели по вътрешна точка на всеки кадастрален контур.
    city = json.loads((OUT / "city" / "manifest.json").read_text(encoding="utf-8"))
    model_at = {}
    for model, fp in city.get("footprints", {}).items():
        for at in fp.get("partPoints", [fp["at"]]):
            point = Point(*from_ll.transform(*at))
            for i in tree.query(point, predicate="within"):
                model_at[int(i)] = int(model)

    # Пробни точки за всички стени наведнъж, за да проверим улиците с една заявка.
    records, probes, owners = [], [], []
    stats = Counter()
    for i, poly in enumerate(parts):
        rec, k, info = meta[i]
        h = info["height"]
        near = [int(j) for j in tree.query(poly.buffer(PARTY_GAP, quad_segs=2), predicate="intersects") if j != i]
        neighbours = [(parts[j], meta[j][2]["height"]) for j in near]
        rings = [poly.exterior, *poly.interiors]
        pieces_all = []
        party_len = 0.0
        for r, ring in enumerate(rings):
            ring = shapely.LinearRing(ring.coords)
            pieces = ring_pieces(ring, party_intervals(ring, poly, neighbours))
            out = []
            for a, b, blind in pieces:
                p0 = ring.interpolate(a); p1 = ring.interpolate(b)
                kind = "p" if blind > 0 else ("c" if r > 0 else "?")
                if kind == "p":
                    party_len += b - a
                if kind == "?":
                    dx, dy = p1.x - p0.x, p1.y - p0.y
                    length = math.hypot(dx, dy) or 1.0
                    nx, ny = dy / length, -dx / length  # навън при контур обратно на часовника
                    mx, my = (p0.x + p1.x) / 2, (p0.y + p1.y) / 2
                    for d in PROBE:
                        probes.append(Point(mx + nx * d, my + ny * d))
                        owners.append((len(records), r, len(out)))
                out.append([(p0.x, p0.y), kind, round(min(blind, 999), 1)])
            pieces_all.append(out)
        mrr = poly.minimum_rotated_rectangle
        edges = [math.dist(a, b) for a, b in zip(mrr.exterior.coords, list(mrr.exterior.coords)[1:3])]
        depth, length = (min(edges), max(edges)) if len(edges) == 2 else (0, 0)
        rect = poly.area / mrr.area if mrr.area else 0
        parcel = (rec.get("cadnum") or "").rsplit(".", 1)[0]
        floors = info["floors"]
        cls = building_class(rec, floors, use_of.get(parcel, ""), party_len / max(poly.exterior.length, 1),
                             rect, depth, length, poly.area)
        stats[cls] += 1
        records.append({"i": i, "rec": rec, "k": k, "info": info, "pieces": pieces_all, "class": cls})

    print(f"Проверка на {len(probes):,} пробни точки за улици…", flush=True)
    hit = np.zeros(len(probes), dtype=bool)
    if probes and public:
        pairs = public_tree.query(np.array(probes, dtype=object), predicate="within")
        hit[np.unique(pairs[0])] = True
    street = defaultdict(bool)
    for flag, key in zip(hit, owners):
        street[key] |= bool(flag)
    for n, rec in enumerate(records):
        for r, out in enumerate(rec["pieces"]):
            for e, piece in enumerate(out):
                if piece[1] == "?":
                    piece[1] = "s" if street[(n, r, e)] else "o"

    # Запис по плочки.
    tiles = defaultdict(list)
    kinds = Counter()
    for rec in records:
        poly = parts[rec["i"]]
        src, info = rec["rec"], rec["info"]
        at = poly.representative_point()
        lon, lat = (round(v, 7) for v in to_ll.transform(at.x, at.y))
        rings, walls = [], []
        for out in rec["pieces"]:
            flat = []
            for x, y in (p for p, _, _ in out):
                plon, plat = to_ll.transform(x, y)
                flat += [round((plon - lon) * 1e7), round((plat - lat) * 1e7)]
            rings.append(flat)
            walls.append("".join(kind for _, kind, _ in out))
            kinds.update(kind for _, kind, _ in out)
        blind = [[b for _, _, b in out] for out in rec["pieces"]]
        item = {
            "id": src.get("cadnum") + (f"#{rec['k']}" if rec["k"] else "") if src.get("cadnum") else None,
            "at": [lon, lat],
            "h": info["height"],
            "floors": info["floors"],
            "floorsKnown": info["floorsKnown"],
            "class": rec["class"],
            "use": src.get("funccode") or "",
            "rings": rings,
            "walls": walls,
            "blind": blind,
        }
        if rec["i"] in model_at:
            item["model"] = model_at[rec["i"]]
        tiles[tile_of(lon, lat)].append(item)

    parent = args.out.parent.resolve()
    parent.mkdir(parents=True, exist_ok=True)
    stage = parent / f".sofia-procedural-{uuid.uuid4().hex}"
    stage.mkdir()
    try:
        digest = hashlib.sha256()
        keys = []
        files = {}
        for (x, y), items in sorted(tiles.items()):
            key = f"{ZOOM}/{x}/{y}"
            body = json.dumps({"buildings": items}, ensure_ascii=False, separators=(",", ":"))
            files[key] = body
            keys.append(key)
            digest.update(key.encode()); digest.update(body.encode())
        version = f"procedural-{digest.hexdigest()[:12]}"
        root = stage / version
        for key, body in files.items():
            path = root / f"{key}.json"
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(body + "\n", encoding="utf-8")
        manifest = {
            "format": FORMAT, "directory": version, "zoom": ZOOM, "tiles": keys,
            "cityDirectory": city["directory"], "buildingCount": len(records),
            "classes": dict(stats.most_common()), "walls": dict(kinds.most_common()),
            "only": args.only or None,
        }
        (stage / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
        args.out.mkdir(parents=True, exist_ok=True)
        if not (args.out / version).exists():
            # Windows понякога държи новите файлове заети за кратко (антивирус, индексиране).
            for attempt in range(10):
                try:
                    root.rename(args.out / version)
                    break
                except PermissionError:
                    if attempt == 9:
                        raise
                    time.sleep(2)
        os.replace(stage / "manifest.json", args.out / "manifest.json")
        size = sum(len(b.encode()) for b in files.values())
        print(f"{len(keys)} плочки, {len(records):,} контура, {size / 1e6:.1f} MB в {args.out / version}")
        print("Типове:", dict(stats.most_common()))
        print("Стени (s улица, o свободна, p калкан, c двор):", dict(kinds.most_common()))
    finally:
        if stage.resolve().parent == parent:
            shutil.rmtree(stage)


if __name__ == "__main__":
    main()
