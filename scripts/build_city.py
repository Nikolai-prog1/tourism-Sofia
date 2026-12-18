"""Подготвя векторни плочки от архивите сгради.zip на КАИС и свързва туристическите обекти.

    python scripts/build_city.py "папка с архивите"

Изисква GDAL с MVT драйвер, Shapely и pyproj. Работи с Python от QGIS.
В плочките се записват контурът, височината и връзката към 3D модел.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import shutil
import uuid
import zipfile
from pathlib import Path

import shapely
from osgeo import gdal, ogr, osr
from pyproj import CRS, Transformer
from shapely import STRtree
from shapely.geometry import MultiPolygon, Point

from build_data import OUT, RELIGIOUS, address_match, height_of, largest_polygon, rings_of, to_lonlat


MIN_ZOOM, MAX_ZOOM = 14, 15
BUILDING_LAYERS = {"muzei", "galerii", "teatri", "arhitektura", "manastiri", "turisticheski_centrove"}
# Кадастърът включва подлеза при Източната порта и подземни обеми при „Сердика“ като сгради.
UNDERGROUND_CADASTRE = {"68134.405.115.1", "68134.405.115.2", "68134.300.579.1", "68134.300.579.7"}


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def polygons(geometry):
    if geometry.geom_type == "Polygon":
        return [geometry]
    return [p for child in getattr(geometry, "geoms", ()) for p in polygons(child)]


def read_cadastre(source):
    archives = sorted(source.rglob("сгради.zip"))
    if not archives:
        raise ValueError(f"В {source} няма архиви сгради.zip")
    geoms, records, seen = [], [], set()
    common_crs = None
    for archive in archives:
        with zipfile.ZipFile(archive) as z:
            member, = [name for name in z.namelist() if name.lower().endswith(".shp")]
        dataset = gdal.OpenEx(f"/vsizip/{{{archive.resolve().as_posix()}}}/{member}", gdal.OF_VECTOR)
        layer = dataset.GetLayer(0)
        crs = CRS.from_wkt(layer.GetSpatialRef().ExportToWkt())
        if common_crs is not None and not crs.equals(common_crs):
            raise ValueError(f"Различна координатна система в {archive}")
        common_crs = crs
        fields = {defn.GetNameRef() for defn in layer.schema}
        keep_fields = fields & {"cadnum", "flrcount", "functype", "immaddr"}
        for feature in layer:
            rec = {field: feature.GetField(field) for field in keep_fields}
            key = rec.get("cadnum")
            if key and key in seen:
                continue
            geometry = feature.GetGeometryRef()
            if geometry is None:
                continue
            geom = shapely.force_2d(shapely.from_wkb(bytes(geometry.ExportToWkb())))
            if not geom.is_valid:
                geom = shapely.make_valid(geom)
            parts = [part for part in polygons(geom) if not part.is_empty and part.area > 0]
            if not parts:
                continue
            if key:
                seen.add(key)
            records.append(rec)
            geoms.append(MultiPolygon(parts))
    print(f"КАИС: {len(geoms):,} сгради от {len(archives)} архива", flush=True)
    return geoms, records, common_crs, len(archives)


def match_place(point, address, tree, geoms, records, religious=False):
    """Ползва попадане в контур, съвпадащ адрес или кратко отстояние."""
    nearby = []
    for i in tree.query(point.buffer(60), predicate="intersects"):
        geom, rec = geoms[i], records[i]
        if geom.area < 12:
            continue
        distance = geom.distance(point)
        same_address = address_match(address, rec.get("immaddr"))
        same_use = rec.get("functype") == RELIGIOUS
        if religious and not same_use and distance > 0:
            continue
        if distance <= 18 or same_address or (religious and same_use and distance <= 35):
            nearby.append((religious and not same_use, distance > 0, not same_address, distance, geom.area, int(i)))
    return min(nearby)[-1] if nearby else None


def site_refs(geoms, records, forward):
    tree = STRtree(geoms)
    cadnum = {rec["cadnum"]: i for i, rec in enumerate(records) if rec.get("cadnum")}
    refs = {}

    def assign(key, coords, address="", religious=False, known=None):
        i = cadnum.get(known)
        if i is None:
            point = Point(*forward.transform(*coords[:2]))
            i = match_place(point, address, tree, geoms, records, religious)
        if i is not None:
            refs[key] = i

    for t in read_json(OUT / "hramove.json")["features"]:
        if t["building"]:
            assign(f't:{t["id"]}', t["building"]["centroid"], t["address"], True, t["building"].get("cadnum"))
    scans = OUT / "scans.json"
    if scans.exists():
        for scan in read_json(scans)["scans"]:
            assign(f's:{scan["id"]}', [scan["lon"], scan["lat"]], scan.get("address", ""), True)

    catalog = read_json(OUT / "layers.json")
    for group in catalog["groups"]:
        for layer in group["layers"]:
            layer_id = layer["id"]
            if layer_id not in BUILDING_LAYERS | {"arheologia", "pametnici"}:
                continue
            for f in read_json(OUT / "layers" / layer["file"])["features"]:
                props = f["properties"]
                name = props.get("name", "").casefold()
                if layer_id == "arheologia" and "ротонд" not in name:
                    continue
                if layer_id == "pametnici" and "гробниц" not in name:
                    continue
                if layer_id == "turisticheski_centrove" and ("читалнята" in name or "трамвай" in name):
                    continue
                assign(f'{layer_id}:{f["id"]}', f["geometry"]["coordinates"], props.get("address", ""), layer_id == "manastiri")
    grouped = {}
    for site in catalog.get("sites", []):
        numbers = site.get("cadastre") or []
        if isinstance(numbers, str):
            numbers = [numbers]
        parts = [cadnum.get(number) for number in numbers]
        if not parts or None in parts:
            continue
        refs.update(dict.fromkeys(site["features"], parts[0]))
        if len(parts) > 1:
            grouped[parts[0]] = parts
    # Допрените части на една сграда споделят контур и номер в плочките.
    primary = {part: i for i, parts in grouped.items() for part in parts}
    return {key: primary.get(i, i) for key, i in refs.items()}, grouped


def build_tiles(directory, geoms, heights, model_ids, crs):
    sr = osr.SpatialReference()
    sr.ImportFromWkt(crs.to_wkt())
    sr.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
    source = gdal.GetDriverByName("MEM").Create("", 0, 0, 0, gdal.GDT_Unknown)
    layer = source.CreateLayer("buildings", sr, ogr.wkbMultiPolygon)
    layer.CreateField(ogr.FieldDefn("h", ogr.OFTReal))
    layer.CreateField(ogr.FieldDefn("model", ogr.OFTInteger))
    definition = layer.GetLayerDefn()
    for i, (geom, height) in enumerate(zip(geoms, heights)):
        # Екструзията с нулева височина пак закрива улицата с плоска повърхност.
        if height == 0:
            continue
        f = ogr.Feature(definition)
        f.SetGeometry(ogr.CreateGeometryFromWkb(geom.wkb))
        f.SetField("h", height)
        if i in model_ids:
            f.SetField("model", model_ids[i])
        layer.CreateFeature(f)
    print("Генериране на плочки z14–z15…", flush=True)
    output = gdal.VectorTranslate(
        str(directory), source, format="MVT", dstSRS="EPSG:3857",
        datasetCreationOptions=[
            f"MINZOOM={MIN_ZOOM}", f"MAXZOOM={MAX_ZOOM}", "COMPRESS=NO", "EXTENT=8192",
            "BUFFER=128", "MAX_SIZE=2000000", "SIMPLIFICATION=1", "SIMPLIFICATION_MAX_ZOOM=0.5",
        ],
    )
    output.Close()
    source.Close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="папка с кадастралните архиви сгради.zip")
    parser.add_argument("--out", type=Path, default=OUT / "city")
    args = parser.parse_args()
    gdal.UseExceptions()
    gdal.SetConfigOption("GDAL_NUM_THREADS", "4")
    geoms, records, crs, archive_count = read_cadastre(args.source)
    heights = [0 if rec.get("cadnum") in UNDERGROUND_CADASTRE else height_of(rec)["height"] for rec in records]
    refs, grouped = site_refs(geoms, records, Transformer.from_crs(4326, crs, always_xy=True))
    indices = sorted(set(refs.values()))
    model_ids = {i: k for k, i in enumerate(indices, start=1)}
    inverse = Transformer.from_crs(crs, 4326, always_xy=True)
    footprints = {}
    for i in indices:
        parts = grouped.get(i)
        geom = largest_polygon(shapely.union_all([geoms[part] for part in parts]) if parts else geoms[i])
        point = geom.representative_point()
        footprints[model_ids[i]] = {
            "at": [round(v, 7) for v in inverse.transform(point.x, point.y)],
            "rings": to_lonlat(rings_of(geom), inverse),
            "height": heights[i],
        }
        if parts:
            footprints[model_ids[i]]["partPoints"] = [
                [round(v, 7) for v in inverse.transform(*geoms[part].representative_point().coords[0])]
                for part in parts
            ]
            model_ids.update(dict.fromkeys(parts, model_ids[i]))
    print(f"Съвпадения с контури: {len(refs)} записа, {len(footprints)} сгради", flush=True)

    parent = args.out.parent.resolve()
    parent.mkdir(parents=True, exist_ok=True)
    stage = parent / f".sofia-city-{uuid.uuid4().hex}"
    stage.mkdir()
    try:
        tiles = stage / "tiles"
        build_tiles(tiles, geoms, heights, model_ids, crs)
        metadata = read_json(tiles / "metadata.json")
        files = sorted(tiles.rglob("*.pbf"))
        if not files:
            raise RuntimeError("GDAL не е генерирал плочки")
        digest = hashlib.sha256()
        keys = []
        for file in files:
            key = file.relative_to(tiles).with_suffix("").as_posix()
            keys.append(key)
            digest.update(key.encode())
            digest.update(file.read_bytes())
        version = f"tiles-{digest.hexdigest()[:12]}"
        manifest = {
            "directory": version, "minzoom": MIN_ZOOM, "maxzoom": MAX_ZOOM,
            "bounds": [float(x) for x in metadata["bounds"].split(",")], "tiles": keys,
            "buildingCount": len(geoms), "archiveCount": archive_count,
            "footprints": footprints, "refs": {k: model_ids[i] for k, i in refs.items()},
        }
        manifest_path = stage / "manifest.json"
        manifest_path.write_text(json.dumps(manifest, separators=(",", ":"), ensure_ascii=False), encoding="utf-8")
        args.out.mkdir(exist_ok=True)
        if not (args.out / version).exists():
            tiles.rename(args.out / version)
        os.replace(manifest_path, args.out / "manifest.json")
        print(f"{len(files)} плочки в {args.out}")
    finally:
        if stage.resolve().parent == parent:
            shutil.rmtree(stage)


if __name__ == "__main__":
    main()
