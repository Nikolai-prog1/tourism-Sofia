"""Подготвя партидите фасади по контурите в текущите кадастрални плочки."""

import json
import math
import os
from functools import lru_cache
from pathlib import Path
from uuid import uuid4

from osgeo import gdal
from pyproj import Transformer
from shapely import from_wkb
from shapely.geometry import Point
from shapely.geometry.polygon import orient
from shapely.ops import unary_union


ROOT = Path(__file__).resolve().parents[1]
CITY = ROOT / "web/data/city"
CATALOG = ROOT / "scripts/facades"


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def write_json(path, data):
    temporary = path.with_name(f".{path.name}.{uuid4().hex}")
    try:
        temporary.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
        os.replace(temporary, path)
    finally:
        temporary.unlink(missing_ok=True)


def tile_at(lon, lat, zoom):
    size = 2 ** zoom
    x = math.floor(size * (lon + 180) / 360)
    y = math.floor(size * (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2)
    return x, y


def compile_batches(atlas, catalogs):
    zoom = atlas["maxzoom"]
    directory = atlas["directory"]
    forward = Transformer.from_crs(4326, 3857, always_xy=True)
    inverse = Transformer.from_crs(3857, 4326, always_xy=True)
    tiles = set(atlas["tiles"])

    @lru_cache(maxsize=24)
    def features(x, y):
        tile = f"{zoom}/{x}/{y}"
        if tile not in tiles:
            return ()
        data = gdal.OpenEx(str(CITY / directory / f"{tile}.pbf"), gdal.OF_VECTOR, open_options=["CLIP=NO"])
        return tuple(
            (from_wkb(bytes(feature.GetGeometryRef().ExportToWkb())), feature["h"], feature["model"])
            for feature in data.GetLayer()
        )

    def match(location, label, expected_height):
        tile = tile_at(*location, zoom)
        point = Point(*forward.transform(*location))
        matches = [(geometry, height, model) for geometry, height, model in features(*tile) if geometry.contains(point)]
        if len(matches) != 1:
            raise ValueError(f"{label}: очаква се един кадастрален контур при {location}, намерени {len(matches)}")
        geometry, height, model = matches[0]
        if model is not None or height != expected_height:
            raise ValueError(f"{label}: контурът при {location} има височина {height} и модел {model}")
        return geometry

    batches = {}
    seen = set()
    for path in catalogs:
        batch = read_json(path)
        buildings, bounds = [], []
        for item in batch["buildings"]:
            label = item["name"]
            if item["id"] in seen:
                raise ValueError(f"Повторен идентификатор на фасада: {item['id']}")
            seen.add(item["id"])
            locations = item["locations"]
            geometry = unary_union([match(location, label, item["baseHeight"]) for location in locations])
            if geometry.geom_type != "Polygon" or not geometry.is_valid:
                raise ValueError(f"{label}: точките трябва да описват един свързан контур")
            polygon = orient(geometry.simplify(0.24, preserve_topology=True), sign=1)
            rings = [[
                [round(value, 7) for value in inverse.transform(*point)]
                for point in ring.coords
            ] for ring in [polygon.exterior, *polygon.interiors]]

            # Проверка и на копията по периферията на плочката.
            west, south = inverse.transform(*geometry.bounds[:2])
            east, north = inverse.transform(*geometry.bounds[2:])
            x0, y0 = tile_at(west, north, zoom)
            x1, y1 = tile_at(east, south, zoom)
            anchors = [Point(*forward.transform(*location)) for location in locations]
            for x in range(x0 - 1, x1 + 2):
                for y in range(y0 - 1, y1 + 2):
                    for part, _, _ in features(x, y):
                        if not any(part.contains(point) for point in anchors):
                            continue
                        if part.difference(geometry.buffer(0.35)).area > 1:
                            raise ValueError(f"{label}: точка в {zoom}/{x}/{y} засяга друг контур")
            bounds.append((west, south, east, north))
            buildings.append({
                key: item[key] for key in ("id", "name", "address", "sources", "design")
            } | {"at": locations[0], "rings": rings, "locations": locations})
        if not bounds:
            raise ValueError(f"{path.name}: празна партида")
        batches[path.stem] = {
            "directory": directory,
            "bounds": [min(b[0] for b in bounds), min(b[1] for b in bounds), max(b[2] for b in bounds), max(b[3] for b in bounds)],
            "buildings": buildings,
        }
    return batches


def main():
    gdal.UseExceptions()
    atlas = read_json(CITY / "manifest.json")
    batches = compile_batches(atlas, sorted(CATALOG.glob("*.json")))
    destination = CITY / "facades"
    destination.mkdir(exist_ok=True)
    index = []
    for name, batch in batches.items():
        file = f"{name}.json"
        write_json(destination / file, batch)
        index.append({"file": file, "bounds": batch["bounds"]})
        print(f"{file}: {len(batch['buildings'])} сгради")
    write_json(destination / "index.json", {"directory": atlas["directory"], "batches": index})


if __name__ == "__main__":
    main()
