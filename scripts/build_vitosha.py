"""Слоевете за Витоша: върхове, хижи и въжени линии → web/data/layers/*.geojson.

    python scripts/build_vitosha.py "../../данни планини"

Върховете и хижите се избират по атрибутите им от peaks.geojson и huts-and-shelters.geojson
(извадки за цяла България). Въжените линии и границата на природния парк са от OpenStreetMap и
стоят в scripts/vitosha_osm.geojson. След скрипта пусни scripts/build_catalog.py.
"""
import argparse
import json
import math
import re
from pathlib import Path

from shapely.geometry import Point, shape

from safe_write import dumps, write_all
from stable_ids import reused_ids

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "web" / "data" / "layers"
OSM = ROOT / "scripts" / "vitosha_osm.geojson"
PEAKS = 15
# Известни върхове под първите 15, които също са в слоя.
KNOWN_PEAKS = ("Камен дел", "Копитото")

# В данните и хотели, почивни домове, вили, заслони и служебни сгради са с kind = alpine_hut.
# Името им казва какво са, затова не са в слоя „Хижи“.
CLOSED_HUT = "Затворена"
NOT_A_HUT = re.compile(r"х-л|п\.\s*д\.|^пд\s|поч\.\s*дом|горски дом|вила|обс\.|станция|заслон|здание|база", re.I)
HUT_PREFIX = re.compile(r"^(стара\s+)?(хижа|х\.|х)\s*", re.I)
HUT_HEIGHT = re.compile(r"\s*\d{3,4}\s*м$")
HUT_NAMES = {"хижа на Горско стопанство": "Хижа на Горското стопанство"}

AERIALWAY = {"gondola": "Кабинков лифт", "cable_car": "Кабинков лифт", "chair_lift": "Седалков лифт",
             "drag_lift": "Ски влек", "platter": "Ски влек", "t-bar": "Ски влек"}
CLOSED = "Не работи"
SEASONAL = "Само през ски сезона"
ZVEZDITSA = 103762788
# Име в сайта и състояние по идентификатор в OpenStreetMap. „Лалето“ е „Витошко лале“ при оператора.
LIFTS = {
    15492301: ("Кабинков лифт Симеоново – Алеко", "Не работи от октомври 2023 г."),
    589917921: ("Кабинков лифт Княжево – Копитото", CLOSED),
    1287713072: ("Драгалевски лифт: Драгалевци – Бай Кръстьо", CLOSED),
    1287713073: ("Драгалевски лифт: Бай Кръстьо – Голи връх", CLOSED),
    1287713074: ("Седалков лифт „Романски“", CLOSED),
    497682119: ("Седалков лифт „Витошко лале 1“", SEASONAL),
    497682117: ("Седалков лифт „Витошко лале 2“", SEASONAL),
    53532390: ("Ски влек „Помагалски“", SEASONAL),
    15887433: ("Ски влек „Ветровала“", SEASONAL),
    ZVEZDITSA: ("Ски влек „Звездица“", SEASONAL),
    1300851610: ("Ски влек „Офелиите – запад“", SEASONAL),
}


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))["features"]


def find(folder, name):
    return next(p for p in sorted(folder.rglob(name)) if "__MACOSX" not in p.parts)


def metres(a, b):
    return math.hypot((a[0] - b[0]) * 111320 * math.cos(math.radians(a[1])), (a[1] - b[1]) * 110574)


def feature(fid, props, geometry):
    return {"type": "Feature", "id": fid, "properties": {k: v for k, v in props.items() if v not in (None, "")},
            "geometry": geometry}


def point(f):
    return {"type": "Point", "coordinates": [round(c, 6) for c in f["geometry"]["coordinates"][:2]]}


def peaks(records, park):
    """Най-високите върхове в парка по атрибута ele, отгоре надолу, и известните от KNOWN_PEAKS."""
    inside = [f for f in records if f["properties"]["class"] == "peak" and f["properties"].get("ele")
              and park.contains(Point(f["geometry"]["coordinates"]))]
    inside.sort(key=lambda f: -f["properties"]["ele"])
    chosen = inside[:PEAKS]
    for name in KNOWN_PEAKS:
        # Копитото е записано два пъти на метър разстояние; взима се по-високият запис.
        if not any(f["properties"]["name"] == name for f in chosen):
            chosen.append(next(f for f in inside if f["properties"].get("name") == name))
    chosen.sort(key=lambda f: -f["properties"]["ele"])
    return [feature(i, {"name": f["properties"]["name"], "ele": round(f["properties"]["ele"])}, point(f))
            for i, f in enumerate(chosen, 1)]


def hut_name(raw):
    if raw in HUT_NAMES:
        return HUT_NAMES[raw]
    name = HUT_HEIGHT.sub("", HUT_PREFIX.sub("", raw)).strip(' "„“')
    return f"Хижа „{name}“"


def huts(records, park):
    """Записите alpine_hut в парка, чието име не казва, че са друг вид сграда.

    Затворените (is_closed при facility_status = closed) остават с closed и състояние „Затворена“;
    на картата знакът им е червен. Разрушените (ruined) не са в слоя.
    """
    out, seen = [], []
    for f in sorted(records, key=lambda f: f["id"]):
        p = f["properties"]
        raw = p.get("name") or ""
        closed = p["is_closed"] and p["facility_status"] == "closed"
        if (p["kind"] != "alpine_hut" or (p["is_closed"] and not closed) or not raw or NOT_A_HUT.search(raw)
                or not park.contains(Point(f["geometry"]["coordinates"]))):
            continue
        name, at = hut_name(raw), point(f)
        if any(name == n and metres(at["coordinates"], c) < 200 for n, c in seen):
            continue
        seen.append((name, at["coordinates"]))
        out.append({
            "name": name, "ele": round(p["elevation_m"]), "approx": p["elevation_approximate"] or None,
            "status": CLOSED_HUT if closed
            else "В ремонт" if re.search(r"Състояние:\s*В ремонт", p.get("description", "")) else None,
            "closed": closed or None,
            "phone": p.get("phone"), "website": p.get("website"), "geometry": at,
        })
    # По име, затворените след работещите: така номерата (и връзките #obekt-hizhi-N) на работещите
    # не се местят, когато се добави затворена хижа.
    out.sort(key=lambda h: (bool(h["closed"]), h["name"]))
    return [feature(i, {k: v for k, v in h.items() if k != "geometry"}, h["geometry"]) for i, h in enumerate(out, 1)]


def lifts(records):
    """Линиите от долната към горната станция."""
    out = []
    by_id = {f["id"]: f for f in records}
    for i, (osm, (name, status)) in enumerate(LIFTS.items(), 1):
        f = by_id[osm]
        line = f["geometry"]["coordinates"]
        # Долната станция е по-далеч от Черни връх. Влекът „Звездица“ е изключение и вече е в тази посока.
        # Посоките са сверени с релефа на картата.
        top = [23.27934, 42.56309]
        if osm != ZVEZDITSA and metres(line[0], top) < metres(line[-1], top):
            line = line[::-1]
        length = f["properties"].get("length") or sum(metres(a, b) for a, b in zip(line, line[1:]))
        out.append(feature(i, {
            "name": name, "kind": AERIALWAY[f["properties"]["aerialway"]], "status": status,
            "closed": status.startswith(CLOSED) or None, "length": round(float(length) / 10) * 10,
        }, {"type": "LineString", "coordinates": line}))
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("source", type=Path, help="папката с peaks.geojson и huts-and-shelters.geojson")
    ap.add_argument("--accept-ids", action="store_true", help="приема номера, които вече сочат към друг обект")
    args = ap.parse_args()
    osm = read(OSM)
    park = shape(next(f for f in osm if f["properties"].get("boundary"))["geometry"])
    built = {
        "varhove": peaks(read(find(args.source, "peaks.geojson")), park),
        "hizhi": huts(read(find(args.source, "huts-and-shelters.geojson")), park),
        "liftove": lifts(osm),
    }
    errors = [f"{name}: няма обекти" for name, features in built.items() if not features]
    for name, features in built.items():
        path = OUT / f"{name}.geojson"
        if path.exists() and not args.accept_ids:
            errors += reused_ids(name, read(path), features)
    if errors:
        raise SystemExit("\n".join(["ГРЕШКА: " + e for e in errors] + ["Нищо не е записано."]))
    write_all({OUT / f"{name}.geojson": dumps({"type": "FeatureCollection", "features": features})
               for name, features in built.items()})
    for name, features in built.items():
        print(f"{name:10} {len(features):3} обекта")


if __name__ == "__main__":
    main()
