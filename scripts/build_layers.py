"""Тематичните слоеве на картата: Data/Layers/*.geojson → web/data/layers/*.geojson.

Каталогът web/data/layers.json казва кои слоеве има и как изглеждат (схемата следва
webgis-kit). Скриптът чисти атрибутите, закръгля координатите, строи линиите на
маршрутите от спирките им и проверява каталога срещу данните.

    python scripts/build_layers.py [--data ../Data]
"""
import argparse
import json
import re
import sys
from pathlib import Path

from shapely.affinity import scale
from shapely.geometry import Point, shape

from safe_write import dumps, write_all
from stable_ids import reused_ids

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_DATA = ROOT.parent / "Data"
WEB = ROOT / "web"
CATALOG = WEB / "data" / "layers.json"
OUT = WEB / "data" / "layers"

# атрибут в източника → име в сайта (останалите се изпускат)
COMMON = {"name": "name", "address": "address", "description": "description", "historical_information": "history"}
EXTRA = ["phone", "email", "website", "opening_hours", "price_range", "seating_capacity", "district", "public_transport"]
POINT_CORRECTIONS = {}
ARCHITECTURE_EXCLUDED = {1, 3, 5, 14, 17, 23, 25, 26, 29}
# Махнати по желание на собственика (18.12.2026): Зала на славата „Христо Стоичков“,
# антропологичният, църковният историко-археологически и земеделският музей;
# северозападната крепостна стена на Сердика.
# Същия ден са махнати и още дванадесет музея, три паметника и четири театъра.
EXCLUDED = {
    "muzei": {1, 3, 5, 7, 8, 9, 10, 12, 13, 15, 20, 21, 22, 23, 27, 28},
    "arheologia": {0},
    "pametnici": {2, 13, 15},
    "teatri": {0, 2, 4, 11},
}
# Театрите от списъка на собственика (18.12.2026), които ги няма в източника.
THEATRE_ADDITIONS = {
    13: ([23.328317, 42.693721], {
        "name": "Театър Сълза и смях",
        "address": "ул. Г.С.Раковски 127",
        "description": "Театърът носи името на трупата „Сълза и смях“, основана през 1892 г. Тя е в началото на професионалния театър в София.",
        "district": "Средец",
        "public_transport": "Тролей 9",
    }),
    14: ([23.346301, 42.695692], {
        "name": "Независим театър",
        "address": "ул. Върбица 12",
        "district": "Оборище",
        "public_transport": "Автобус: 75, 213, 214; трамвай: 20, 22, 23",
    }),
}
PRINTING_HOUSE = {
    "name": "Бившата Държавна печатница · „Квадрат 500“",
    "address": "ул. „19 февруари“ № 1",
    "description": "Сградата на бившата Държавна печатница, проектирана от Фридрих Шванберг, днес е част от Националната галерия „Квадрат 500“.",
}
# Имената на забележителните сгради без „Сградата на“ (по желание на собственика, 18.12.2026).
ARCHITECTURE_NAMES = {
    0: "Джамия „Баня баши“",
    2: "Буюк джамия",
    4: "Народен театър „Иван Вазов“",
    6: "Софийска минерална баня",
    7: "Съдебна палата",
    8: "Храм-паметник „Св. Ал. Невски“",
    9: "Софийски университет „Св. Климент Охридски“",
    10: "Църква „Св. Седмочисленици“",
    11: "Народна библиотека „Св. св. Кирил и Методий“",
    12: "Българска академия на науките (БАН)",
    13: "Българска народна банка (БНБ)",
    15: "Централни хали",
    16: "Централен универсален магазин (ЦУМ)",
    18: "Народно събрание",
    19: "Национален дворец на културата (НДК)",
    20: "Партиен дом",
    21: "Софийска опера и балет",
    22: "Софийска синагога",
    27: "Синодална палата",
    28: "Княжески дворец",
}
ARCHITECTURE_ADDITIONS = {
    30: ([23.322154, 42.697034], {
        "name": "Хотел „София Балкан Палас“ (бивш „Шератон“)",
        "address": "пл. „Света Неделя“ № 5",
        "description": "Хотел „Балкан“, по-късно „Шератон“, заема западното крило на южната сграда на Ларгото. До него е Президентството, а във вътрешния двор се намира Ротондата „Св. Георги“.",
        "website": "https://www.sofiabalkanpalace.com/",
    }),
    31: ([23.323788, 42.697936], {
        "name": "Министерски съвет",
        "address": "бул. „Княз Александър Дондуков“ № 1",
        "description": "Министерският съвет заема източната част на северната сграда на Ларгото. Главният вход е откъм бул. „Княз Александър Дондуков“, а западното крило на ансамбъла е ЦУМ.",
        "website": "https://www.gov.bg/",
    }),
    32: ([23.32402, 42.69685], {
        "name": "Президентство",
        "address": "бул. „Княз Александър Дондуков“ № 2",
        "description": "Сградата на Президентството е завършена през 1956 г. и е част от Ларгото. Парадният вход е откъм пл. „Атанас Буров“, а във вътрешния двор се намира Ротондата „Св. Георги“.",
        "website": "https://www.president.bg/",
    }),
}

# Център на контура от подложката или точката на самия паметник в OpenStreetMap.
MONUMENT_POINTS = {
    0: [23.332476, 42.691486],  # КАИС, гробницата в контур 69, OSM 456857607
    1: [23.334650, 42.693484],  # Между двете статуи 3688583817 и 3688583818
    2: [23.310420, 42.692254],  # Контур 251683273
    3: [23.323834, 42.692389],  # 3527080400
    4: [23.338432, 42.694498],  # Контур 696756848
    5: [23.328590, 42.688223],  # 1117218042
    6: [23.333947, 42.694301],  # 2289261248
    7: [23.335334, 42.694949],  # 1678441192
    8: [23.333440, 42.693892],  # 3534142163
    9: [23.330184, 42.695859],  # 2637650781
    10: [23.332318, 42.693743],  # Контур 310482763
    11: [23.331506, 42.696365],  # 4913020290
    12: [23.335329, 42.696665],  # 212950297
    13: [23.334500, 42.690685],  # Център на площадката на постамента 353308317
    14: [23.321398, 42.697961],  # Контур на постамента 1473691885
    15: [23.329365, 42.695968],  # 3514048761
    16: [23.323952, 42.693976],  # 3526994601
    17: [23.330365, 42.696431],  # 3540035696
}
ROUTE_MONUMENTS = {39: 10, 43: 11, 46: 9, 57: 14}
# Сайт и редовно работно време от страниците на самите музеи, проверени на 28.12.2026.
# Празничните промени не са тук: посетителят ги вижда на сайта.
MUSEUM_VISITS = {
    0: ("https://www.sofiahistorymuseum.bg/bg/obekti/grobniza-knjz-batenberg",
        "Вторник–събота: 9:00–17:00"),
    2: ("https://boyanachurch.org/",
        "Всеки ден: април–октомври 9:30–18:00, ноември–март 9:00–17:30. Каса до 30 минути преди затваряне."),
    4: ("https://www.earthandman.org/",
        "Всеки ден: 10:00–18:00"),
    6: ("https://nlmuseum.bg/",
        "Понеделник–събота: 10:00–17:30"),
    11: ("https://nationalgallery.bg/bg/visiting/museum-of-socialist-period/",
        "Вторник–неделя: 10:00–18:00. Каса до 17:30."),
    14: ("https://naim.bg/",
        "Май–октомври: всеки ден 10:00–18:00. Ноември–април: вторник–неделя 10:00–17:00."),
    16: ("https://historymuseum.org/",
        "Всеки ден: април–септември 9:30–19:00, октомври–март 9:30–18:00. Каса до 45 минути преди затваряне."),
    17: ("https://militarymuseum.bg/",
        "Сряда–неделя: 10:00–18:00. Каса до 17:00."),
    18: ("https://www.nmnhs.com/",
        "Всеки ден: 10:00–18:00. Последен вход 17:30."),
    19: ("https://polytechnic-museum.com/",
        "Понеделник–събота: през лятото 9:30–18:00, през зимата 9:00–17:00. Каса до 30 минути преди затваряне."),
    24: ("https://www.sofiahistorymuseum.bg/",
        "Вторник–неделя: 10:00–18:00. Последен вход 17:30."),
    25: ("https://www.sofiahistorymuseum.bg/bg/obekti/kompleks-serdica",
        "Експозиция: май–октомври всеки ден, ноември–април вторник–неделя, 10:00–18:00. Последен вход 17:30."),
    26: ("https://nationalgallery.bg/bg/visiting/sofia-arsenal-museum-of-contemporary-art/",
        "Вторник–неделя: 10:00–18:00. Каса до 17:30."),
    29: ("https://iefem.bas.bg/",
        "Вторник–неделя: 10:00–18:00. Каса до 17:30."),
    30: ("https://www.sofiahistorymuseum.bg/bg/obekti/bazilika-sveta-sofia",
        "Май–октомври: всеки ден 10:00–18:00, без третия понеделник от месеца. Ноември–април: вторник–неделя 10:00–17:30."),
}
PARK_KIND = {"Зп": "Парк", "Тго": "Градина", "Тзсп": "Специална зелена площ"}


def text(v):
    if v is None:
        return None
    s = re.sub(r"\s+", " ", str(v)).strip()
    return s or None


def website(v):
    s = text(v)
    if not s:
        return None
    return s if re.match(r"https?://", s) else "https://" + s.lstrip("/")


def email(v):
    s = text(v)
    return s if s and re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", s) else None


def rnd(coords, nd):
    if isinstance(coords[0], (int, float)):
        return [round(coords[0], nd), round(coords[1], nd)]
    out = [rnd(c, nd) for c in coords]
    if out and isinstance(out[0][0], (int, float)):  # пръстен: без повторени съседни точки
        out = [p for i, p in enumerate(out) if i == 0 or p != out[i - 1]]
    return out


def props_of(p, layer_id):
    o = {COMMON[k]: text(p.get(k)) for k in COMMON}
    for k in EXTRA:
        if k in p:
            o[k] = website(p[k]) if k == "website" else email(p[k]) if k == "email" else text(p[k])
    if layer_id == "parkove":
        kind = PARK_KIND.get(p.get("new_end"), "Зелена площ")
        o["kind"] = kind
        if not o["name"]:
            o["name"] = kind
            o["unnamed"] = True
        area = p.get("area_kv_m") or p.get("area_m")
        if area:
            o["area"] = f"{area / 10000:.1f} ха".replace(".", ",") if area >= 10000 else f"{round(area):,} м²".replace(",", " ")
        if p.get("perc_tree_massifs"):
            o["trees"] = f"{round(p['perc_tree_massifs'])} % от площта"
    if layer_id == "parkove_vhodove":
        o["name"] = "Вход на парк"
        o["note"] = text(p.get("note"))
    if "route_id" in p:
        o["route_id"] = p["route_id"]
        o["route_name"] = text(p.get("route_name"))
        o["stop"] = p.get("stop_order")
        o["route_description"] = text(p.get("route_description"))
    return {k: v for k, v in o.items() if v not in (None, "")}


def update_places(lid, features):
    features = [f for f in features if f["id"] not in EXCLUDED.get(lid, ())]
    if lid == "arhitektura":
        features = [f for f in features if f["id"] not in ARCHITECTURE_EXCLUDED | ARCHITECTURE_ADDITIONS.keys()]
        for f in features:
            if f["id"] == 24:
                f["properties"].update(PRINTING_HOUSE)
            if f["id"] in ARCHITECTURE_NAMES:
                f["properties"]["name"] = ARCHITECTURE_NAMES[f["id"]]
        features.extend({
            "type": "Feature", "id": fid, "properties": props,
            "geometry": {"type": "Point", "coordinates": point},
        } for fid, (point, props) in ARCHITECTURE_ADDITIONS.items())
    if lid == "teatri":
        features = [f for f in features if f["id"] not in THEATRE_ADDITIONS]
        features.extend({
            "type": "Feature", "id": fid, "properties": dict(props),
            "geometry": {"type": "Point", "coordinates": point},
        } for fid, (point, props) in THEATRE_ADDITIONS.items())
    if lid == "muzei":
        for f in features:
            if f["id"] in MUSEUM_VISITS:
                f["properties"]["website"], f["properties"]["opening_hours"] = MUSEUM_VISITS[f["id"]]
    if lid in {"pametnici", "marshruti"}:
        points = MONUMENT_POINTS if lid == "pametnici" else {
            fid: MONUMENT_POINTS[mid] for fid, mid in ROUTE_MONUMENTS.items()
        }
        for f in features:
            if f["id"] in points and f["geometry"]["type"] == "Point":
                f["geometry"]["coordinates"] = points[f["id"]]
            if lid == "pametnici" and f["id"] == 13:
                f["properties"]["description"] = (
                    "Постаментът е в Княжеската градина. Фигурите на върха са свалени през декември 2023 г."
                )
    return features


def build_layer(src, layer):
    fc = json.loads(src.read_text(encoding="utf-8"))
    lid, geom = layer["id"], layer["geometry"]
    nd = 5 if geom == "polygon" else 6
    feats = []
    for i, f in enumerate(fc["features"]):
        if not f.get("geometry"):
            continue
        props = props_of(f["properties"], lid)
        if lid == "parkove" and props.get("unnamed"):
            continue
        geometry = f["geometry"]
        coords = POINT_CORRECTIONS.get((lid, props.get("name"))) if geometry["type"] == "Point" else None
        feats.append({"type": "Feature", "id": i, "properties": props,
                      "geometry": {"type": geometry["type"], "coordinates": rnd(coords or geometry["coordinates"], nd)}})
    feats = update_places(lid, feats)
    if geom == "route":
        # линия на всеки маршрут: спирките по реда им (права линия между тях, не уличен маршрут)
        routes = {}
        for f in feats:
            routes.setdefault(f["properties"]["route_id"], []).append(f)
        for rid, stops in sorted(routes.items()):
            stops.sort(key=lambda f: f["properties"].get("stop", 0))
            for n, f in enumerate(stops, 1):
                f["properties"]["stops"] = len(stops)
                f["properties"]["n"] = n
            if len(stops) > 1:
                feats.append({"type": "Feature", "id": 100000 + rid,
                              "properties": {"route_id": rid, "route_name": stops[0]["properties"]["route_name"], "line": True},
                              "geometry": {"type": "LineString", "coordinates": [s["geometry"]["coordinates"] for s in stops]}})
    return {"type": "FeatureCollection", "features": feats}


def add_park_entrances(parks, entrances):
    lon_scale, lat_scale = 81800, 111000  # метри на градус в София
    points = {}
    for f in entrances["features"]:
        if f["geometry"]["type"] == "Point":
            lon, lat = f["geometry"]["coordinates"]
            points[lon, lat] = Point(lon * lon_scale, lat * lat_scale)
    for park in parks["features"]:
        boundary = scale(shape(park["geometry"]).boundary, lon_scale, lat_scale, origin=(0, 0))
        access = [at for at, point in points.items() if boundary.distance(point) <= 30]
        if access:
            park["properties"]["entrances"] = access


def validate(catalog, built):
    """Като `npm run validate` в webgis-kit: каталогът трябва да съвпада с данните."""
    errors = []
    ids = set()
    for g in catalog["groups"]:
        for l in g["layers"]:
            if l["id"] in ids:
                errors.append(f"повторен слой {l['id']}")
            ids.add(l["id"])
            fc = built.get(l["id"])
            if not fc or not fc["features"]:
                errors.append(f"{l['id']}: няма обекти")
                continue
            if l["geometry"] == "route" and not any(f["properties"].get("line") for f in fc["features"]):
                errors.append(f"{l['id']}: няма линии на маршрути")
        flt = g.get("filter")
        if flt:
            field = flt["field"]
            if not any(field in f["properties"] for l in g["layers"] for f in built.get(l["id"], {"features": []})["features"]):
                errors.append(f"{g['id']}: полето за филтър {field} липсва в данните")
    known = set(catalog["fields"]) | {"name", "address", "description", "history", "note", "unnamed", "entrances", "route_id",
                                       "route_name", "stop", "stops", "n", "route_description", "line", "approx", "closed"}
    for lid, fc in built.items():
        for f in fc["features"]:
            extra = set(f["properties"]) - known
            if extra:
                errors.append(f"{lid}: полета без етикет в каталога: {sorted(extra)}")
                break
    return errors


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", type=Path, default=DEFAULT_DATA)
    ap.add_argument("--accept-ids", action="store_true",
                    help="приема номера, които вече сочат към друг обект (първо поправи снимките, местата и моделите)")
    args = ap.parse_args()
    catalog = json.loads(CATALOG.read_text(encoding="utf-8"))
    built, errors = {}, []
    for g in catalog["groups"]:
        for layer in g["layers"]:
            if layer.get("source"):  # прави го друг скрипт (build_vitosha.py); тук само се проверява
                built[layer["id"]] = json.loads((OUT / layer["file"]).read_text(encoding="utf-8"))
                continue
            src = args.data / "Layers" / layer["file"]
            fc = build_layer(src, layer)
            built[layer["id"]] = fc
            if (OUT / layer["file"]).exists() and not args.accept_ids:
                before = json.loads((OUT / layer["file"]).read_text(encoding="utf-8"))["features"]
                errors += reused_ids(layer["id"], before, fc["features"])
    if {"parkove", "parkove_vhodove"} <= built.keys():
        add_park_entrances(built["parkove"], built["parkove_vhodove"])
    # Проверката е преди записа: при грешка предишните слоеве остават непроменени.
    errors += validate(catalog, built)
    if errors:
        for e in errors:
            print("ГРЕШКА:", e, file=sys.stderr)
        print("Нищо не е записано.", file=sys.stderr)
        sys.exit(1)
    files = {OUT / layer["file"]: dumps(built[layer["id"]])
             for g in catalog["groups"] for layer in g["layers"] if not layer.get("source")}
    write_all(files)
    for path, data in files.items():
        print(f"{path.stem:26} {len(built[path.stem]['features']):5} обекта  {len(data) / 1024:7.0f} KB")


if __name__ == "__main__":
    main()
