"""Подготвя линии и спирки за картата от официалния статичен GTFS архив на ЦГМ."""
import argparse
import csv
import hashlib
import io
import json
from collections import defaultdict
from pathlib import Path
from zipfile import ZipFile

from shapely.geometry import LineString

OUT = Path(__file__).resolve().parents[1] / "web/data/transport"
PORTAL = "https://urbandata.sofia.bg/dataset/gtfs-static"
FEED = "https://gtfs.sofiatraffic.bg/api/v1/static"
MODES = {"0": "tram", "1": "metro", "3": "bus", "11": "trolley"}


def rows(archive, name):
    with io.TextIOWrapper(archive.open(f"{name}.txt"), encoding="utf-8-sig", newline="") as stream:
        yield from csv.DictReader(stream)


def route_name(row):
    return row["route_short_name"].strip() or row.get("route_long_name", "").strip() or row["route_id"]


def stop_positions(archive):
    return {
        row["stop_id"]: {
            "id": row["stop_id"], "code": row.get("stop_code", ""),
            "name": row["stop_name"], "at": [round(float(row["stop_lon"]), 6), round(float(row["stop_lat"]), 6)],
            "group": row.get("parent_station", ""),
        }
        for row in rows(archive, "stops") if row["stop_lat"] and row["stop_lon"]
    }


def geometry(points):
    if len(points) < 2:
        return ()
    line = LineString(points).simplify(0.000075, preserve_topology=False)
    if line.length == 0:
        return ()
    return tuple((round(x, 6), round(y, 6)) for x, y in line.coords)


def save(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")


def build(archive_path, destination):
    with ZipFile(archive_path) as archive:
        info = next(rows(archive, "feed_info"), {})
        routes = {}
        for row in rows(archive, "routes"):
            kind = row["route_type"]
            if kind not in MODES:
                raise ValueError(f"Unknown Sofia GTFS route_type {kind}")
            routes[row["route_id"]] = {"name": route_name(row), "longName": row["route_long_name"], "mode": MODES[kind]}
        stops = stop_positions(archive)
        trips = {}
        running = set()
        by_shape = defaultdict(set)
        heads = defaultdict(set)
        for row in rows(archive, "trips"):
            route, trip, shape_id = row["route_id"], row["trip_id"], row.get("shape_id", "")
            trips[trip] = (route, shape_id)
            running.add(route)
            if shape_id:
                by_shape[shape_id].add(route)
            if headsign := row.get("trip_headsign"):
                heads[route].add(headsign)

        shape_points = defaultdict(list)
        for row in rows(archive, "shapes"):
            shape = row["shape_id"]
            if shape in by_shape:
                shape_points[shape].append((int(row["shape_pt_sequence"]), float(row["shape_pt_lon"]), float(row["shape_pt_lat"])))

        used_stops = defaultdict(set)
        missing_shape = defaultdict(list)
        for row in rows(archive, "stop_times"):
            trip, stop = row["trip_id"], row["stop_id"]
            if trip not in trips or stop not in stops:
                continue
            route, shape_id = trips[trip]
            used_stops[stop].add(route)
            if len(shape_points.get(shape_id, ())) < 2:
                missing_shape[trip].append((int(row["stop_sequence"]), stops[stop]["at"]))

    coordinates = defaultdict(set)
    approximations = defaultdict(set)
    for shape_id, points in shape_points.items():
        line = geometry([(lon, lat) for _, lon, lat in sorted(points)])
        if line:
            for route in by_shape[shape_id]:
                coordinates[route].add(line)
    for trip, points in missing_shape.items():
        line = geometry([at for _, at in sorted(points)])
        if line:
            approximations[trips[trip][0]].add(line)

    geometries = {mode: [] for mode in MODES.values()}
    for route_id, route in routes.items():
        route["destinations"] = sorted(heads[route_id])
        for paths, approximate in ((coordinates, False), (approximations, True)):
            if paths[route_id]:
                geometries[route["mode"]].append({
                    "type": "Feature", "properties": {"route": route_id, "line": route["name"], "approximate": approximate},
                    "geometry": {"type": "MultiLineString", "coordinates": sorted(paths[route_id])},
                })
    for stop_id, lines in used_stops.items():
        stops[stop_id]["lines"] = sorted(lines)

    destination.mkdir(parents=True, exist_ok=True)
    for mode, features in geometries.items():
        save(destination / f"{mode}.geojson", {"type": "FeatureCollection", "features": features})
    counts = {mode: sum(routes[id]["mode"] == mode for id in running) for mode in MODES.values()}
    network = {
        "source": PORTAL, "feed": FEED, "agency": info.get("feed_publisher_name", "Център за градска мобилност"),
        "license": "CC BY-SA 4.0", "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/",
        "from": info.get("feed_start_date", ""), "until": info.get("feed_end_date", ""),
        "sha256": hashlib.sha256(archive_path.read_bytes()).hexdigest(),
        "routes": routes, "stops": [stops[stop_id] for stop_id in sorted(used_stops)],
    }
    save(destination / "network.json", network)
    print(f"{len(running)} routes with trips, {len(used_stops)} stops, {sum(map(len, coordinates.values()))} GTFS shapes")
    print(f"Modes: {counts}. Catalog entries without trips: {len(routes) - len(running)}.")
    missing = running - {feature["properties"]["route"] for features in geometries.values() for feature in features}
    if missing:
        print(f"Routes with trips and no usable path: {sorted(missing)}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path)
    parser.add_argument("--out", type=Path, default=OUT)
    args = parser.parse_args()
    build(args.archive, args.out)
