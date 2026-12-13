"""Слоят „Витоша“: хижи, ски писти, маршрути и въжени линии → web/data/layers/vitosha_*.geojson.

Източници (всички с данни от OpenStreetMap, ODbL 1.0):
  * хижите, лифтовете и маркираните маршрути: проверените данни на vitosha-peak-explorer
    (public/data/huts.geojson, lifts.geojson, marked-trails.geojson); там е и състоянието на
    лифтовете и хижите с източника му;
  * ски пистите и стълбовете на лифтовете: OSM таговете в изданието на Overture Maps
    (theme=base: land_use winter_sports и infrastructure aerialway pylon), без ключ, от S3.

    python scripts/build_vitosha.py --explorer ../vitosha-peak-explorer [--overture 2026-11-18.0]

Нужни: pyarrow и shapely. След скрипта пусни build_catalog.py, за да влязат обектите в търсачката.
"""
import argparse
import json
import math
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "web" / "data" / "layers"
# Витоша с подножието ѝ: от Княжево до Ярлово и от Владая до Железница.
BBOX = (23.05, 42.42, 23.45, 42.70)
OVERTURE_BUCKET = "overturemaps-us-west-2/release/{release}/theme=base/type={kind}"

LIFT_KIND = {
    "gondola": "Кабинков лифт", "cable_car": "Въжена линия", "mixed_lift": "Комбиниран лифт",
    "chair_lift": "Седалков лифт", "drag_lift": "Ски влек", "t-bar": "Ски влек (котва)",
    "j-bar": "Ски влек", "platter": "Ски влек (паничка)", "rope_tow": "Въжен влек",
}
# Лифтовете носят хората над земята: тях рисуваме в 3D. Влековете ги теглят по земята.
CARRIES = {"gondola", "cable_car", "mixed_lift", "chair_lift"}
STATUS = {"open": "Работи", "closed": "Не работи"}
HUT_KIND = {"hut": "Хижа", "lodge": "Почивна станция", "shelter": "Заслон"}
# Европейската скала на пистите; цветът е цветът на знака на пистата.
DIFFICULTY = {
    "novice": ("Начинаещи (зелена)", "#2e8b57"), "easy": ("Лесна (синя)", "#1f6fd1"),
    "intermediate": ("Средна (червена)", "#d23a2f"), "advanced": ("Трудна (черна)", "#1d1d1d"),
    "expert": ("Много трудна (черна)", "#1d1d1d"), "freeride": ("Извън пистите", "#e07b00"),
}
PISTE_KIND = {"downhill": "Ски писта", "nordic": "Писта за ски бягане", "skitour": "Ски туринг", "sled": "Шейни"}
MARKING = {"red": ("червена", "#d23a2f"), "blue": ("синя", "#1f6fd1"), "green": ("зелена", "#2e8b57"), "yellow": ("жълта", "#d9a400")}
TRAIL_DEFAULT = "#7a4e9c"


def fmt(n):
    return f"{n:,}".replace(",", " ")


def km(m):
    return f"{fmt(round(m))} м" if m < 1000 else f"{m / 1000:.1f} км".replace(".", ",")


def metres(a, b):
    lat = math.radians((a[1] + b[1]) / 2)
    return 6371008.8 * math.hypot(math.radians(b[0] - a[0]) * math.cos(lat), math.radians(b[1] - a[1]))


def line_length(lines):
    return sum(metres(p, q) for line in lines for p, q in zip(line, line[1:]))


def r7(c):
    return [round(c[0], 6), round(c[1], 6)]


def feature(i, geometry, **props):
    return {"type": "Feature", "id": i, "properties": {k: v for k, v in props.items() if v not in (None, "")}, "geometry": geometry}


def hut_name(name, kind):
    name = re.sub(r"^(х\.|хижа)\s+", "Хижа ", name.strip(), flags=re.I)
    name = re.sub(r"^з\.\s+", "Заслон ", name)
    if kind == "hut" and not re.match(r"(Хижа|Горски дом)", name):
        name = f"Хижа „{name}“"
    if kind == "shelter" and not name.startswith("Заслон") and "заслон" not in name.lower():
        name = f"Заслон {name}"
    return name


def huts(explorer):
    src = json.loads((explorer / "public/data/huts.geojson").read_text(encoding="utf-8"))
    out = []
    for f in sorted(src["features"], key=lambda f: hut_name(f["properties"]["name_bg"], f["properties"]["kind"])):
        p = f["properties"]
        d = {k: v["value"] for k, v in p.get("details", {}).items()}
        status = d.get("status")
        out.append(feature(
            len(out), {"type": "Point", "coordinates": r7(f["geometry"]["coordinates"])},
            name=hut_name(p["name_bg"], p["kind"]),
            kind=HUT_KIND.get(p["kind"], "Хижа"),
            elevation=f"{fmt(p['elevation_m'])} м" if p.get("elevation_m") else None,
            beds=str(d["capacity_beds"]) if d.get("capacity_beds") else None,
            status="Не работи (по Дирекция „Природен парк Витоша“)" if status == "closed" else None,
            description=d.get("notes_bg") or (d.get("description") if re.search("[а-я]", d.get("description", "")) else None),
            phone=d.get("phone") if isinstance(d.get("phone"), str) else None,
            email=d.get("email"),
            website=d.get("website"),
            osm=p.get("osm_url"),
        ))
    return out


def trails(explorer):
    src = json.loads((explorer / "public/data/marked-trails.geojson").read_text(encoding="utf-8"))
    out = []
    for f in sorted(src["features"], key=lambda f: (f["properties"]["name_bg"] or "я")):
        p = f["properties"]
        g = f["geometry"]
        lines = g["coordinates"] if g["type"] == "MultiLineString" else [g["coordinates"]]
        colour = p.get("colour")
        marking, hex_ = MARKING.get(colour, (None, TRAIL_DEFAULT))
        name = p["name_bg"] or (f"Маршрут с {marking} маркировка" if marking else "Маркиран маршрут")
        name = re.sub(r"\s*-\s*$", "", name).replace(" - ", " – ").replace("черни връх", "Черни връх")
        out.append(feature(
            len(out), {"type": "MultiLineString", "coordinates": [[r7(c) for c in line] for line in lines]},
            name=name, kind="Маркиран туристически маршрут",
            length=km(p["length_km"] * 1000),
            marking=f"{marking.capitalize()} лента" if marking and (p.get("osmc_symbol") or "").endswith("_bar") else (marking.capitalize() if marking else None),
            color=hex_, osm=p.get("osm_url"),
        ))
    return out


def overture(kind, release):
    import pyarrow.compute as pc
    import pyarrow.dataset as ds
    import pyarrow.fs as fs
    s3 = fs.S3FileSystem(anonymous=True, region="us-west-2")
    data = ds.dataset(OVERTURE_BUCKET.format(release=release, kind=kind), filesystem=s3, format="parquet")
    w, s, e, n = BBOX
    flt = ((pc.field("bbox", "xmin") > w) & (pc.field("bbox", "xmax") < e)
           & (pc.field("bbox", "ymin") > s) & (pc.field("bbox", "ymax") < n) & (pc.field("subtype") == ("winter_sports" if kind == "land_use" else "aerialway")))
    return data.to_table(filter=flt, columns=["id", "names", "class", "geometry", "source_tags", "sources"]).to_pylist()


def pistes(rows):
    from shapely import wkb
    groups = {}
    for r in rows:
        tags = dict(r["source_tags"] or {})
        kind = tags.get("piste:type")
        if kind not in PISTE_KIND:
            continue
        g = wkb.loads(r["geometry"])
        if g.geom_type != "LineString":
            continue
        name = (r["names"] or {}).get("primary") or ""
        key = (kind, name or (tags.get("piste:difficulty") if kind == "downhill" else ""))
        grp = groups.setdefault(key, {"kind": kind, "name": name, "tags": tags, "lines": [], "osm": []})
        grp["lines"].append([r7(c) for c in g.coords])
        rec = (r["sources"] or [{}])[0].get("record_id", "")
        if rec.startswith("w"):
            grp["osm"].append(rec[1:].split("@")[0])
    out = []
    order = list(PISTE_KIND)
    for (kind, _), grp in sorted(groups.items(), key=lambda kv: (order.index(kv[0][0]), int(kv[1]["tags"].get("ref", 99)), kv[1]["name"])):
        tags = grp["tags"]
        diff, colour = DIFFICULTY.get(tags.get("piste:difficulty"), (None, "#4a6fa5"))
        if kind != "downhill":
            colour = {"nordic": "#2a7f9e", "skitour": "#8a5a2b", "sled": "#9b59b6"}[kind]
        name = grp["name"] or {"downhill": "Писта без име", "nordic": "Писти за ски бягане", "skitour": "Ски туринг маршрути", "sled": "Шейни"}[kind]
        out.append(feature(
            len(out), {"type": "MultiLineString", "coordinates": grp["lines"]},
            name=name, kind=PISTE_KIND[kind], difficulty=diff,
            length=km(line_length(grp["lines"])), color=colour,
            osm=f"https://www.openstreetmap.org/way/{grp['osm'][0]}" if grp["osm"] else None,
        ))
    return out


def lifts(explorer, pylon_rows):
    from shapely import wkb
    src = json.loads((explorer / "public/data/lifts.geojson").read_text(encoding="utf-8"))
    checked = next(iter(src.get("sources", {}).values()), {}).get("checked", "")
    pylons = [wkb.loads(r["geometry"]).coords[0] for r in pylon_rows if r["class"] == "pylon"]
    out = []
    for f in sorted(src["features"], key=lambda f: (f["properties"]["kind"] not in CARRIES, f["properties"]["name_bg"])):
        p = f["properties"]
        line = [r7(c) for c in f["geometry"]["coordinates"]]
        towers = []
        if p["kind"] in CARRIES:
            # Стълбовете от OSM, които са на трасето (до 25 м), подредени по него.
            def along(pt):
                best, at, run = 1e9, 0, 0
                for a, b in zip(line, line[1:]):
                    seg = metres(a, b)
                    ax, ay = (b[0] - a[0]), (b[1] - a[1])
                    t = 0 if seg == 0 else max(0, min(1, ((pt[0] - a[0]) * ax + (pt[1] - a[1]) * ay) / (ax * ax + ay * ay)))
                    q = [a[0] + t * ax, a[1] + t * ay]
                    d = metres(pt, q)
                    if d < best:
                        best, at = d, run + t * seg
                    run += seg
                return best, at
            near = sorted((at, r7(pt)) for pt in pylons for d, at in [along(pt)] if d < 25)
            towers = [pt for _, pt in near]
            if len(towers) < 2:
                # Без стълбове в OSM: върховете на линията, без тези на по-малко от 40 м един от друг.
                towers = [c for k, c in enumerate(line[1:-1], 1) if metres(c, line[k - 1]) > 40]
        length = p.get("length_m") or line_length([line])
        status = STATUS[p["status"]]
        when = ".".join(reversed(checked.split("-"))) if checked else ""
        out.append(feature(
            len(out), {"type": "LineString", "coordinates": line},
            name=p["name_bg"], kind=LIFT_KIND.get(p["kind"], "Лифт"), lift=p["kind"],
            status=f"{status} (към {when})" if when else status,
            open=p["status"] == "open",
            length=km(length),
            capacity=f"{fmt(p['capacity_per_hour'])} души/час" if p.get("capacity_per_hour") else None,
            seats=p.get("occupancy"),
            pylons=towers or None,
            color="#c0392b" if p["status"] == "open" else "#6b6b6b",
            osm=p.get("osm_url"),
        ))
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--explorer", type=Path, default=ROOT.parent / "vitosha-peak-explorer")
    ap.add_argument("--overture", default="2026-11-18.0", help="издание на Overture Maps")
    args = ap.parse_args()
    layers = {
        "vitosha_hizhi": huts(args.explorer),
        "vitosha_pisti": pistes(overture("land_use", args.overture)),
        "vitosha_marshruti": trails(args.explorer),
        "vitosha_lifti": lifts(args.explorer, overture("infrastructure", args.overture)),
    }
    OUT.mkdir(parents=True, exist_ok=True)
    for name, features in layers.items():
        path = OUT / f"{name}.geojson"
        path.write_text(json.dumps({"type": "FeatureCollection", "features": features}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        print(f"{name:20} {len(features):4} обекта  {path.stat().st_size / 1024:6.0f} KB")


if __name__ == "__main__":
    main()
