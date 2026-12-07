"""Свързва обектите от GeoJSON слоевете със сградите от кадастъра (КАИС).

За всеки обект (точка):
  1. проектира точката от WGS84 в БГС2005 (проекцията е взета от .prj на КАИС);
  2. намира сградата, в която точката попада (point-in-polygon, STRtree индекс);
     ако точката е извън всички контури, взима най-близката сграда до MAX_SNAP_M,
     като предпочита сгради с функция „Култова, религиозна сграда“;
  3. височина = етажност (flrcount) x височина на етаж. Ако сградата има поле с
     височина на етаж, се ползва то, иначе FLOOR_HEIGHT_M (3 м).

Изход (в web/data/):
  <слой>.json          обектите + контура на сградата (lon/lat и локални метри) + височина
  <слой>_context.json  околните кадастрални сгради (за контекст в 3D)

Пускане:  python scripts/build_data.py  [--data "<път до Data>"]
Изисква:  pyshp, shapely>=2, pyproj
"""

from __future__ import annotations

import argparse
import json
import math
import re
from html import escape as esc
import sys
from pathlib import Path

from pyproj import CRS, Transformer
from shapely import STRtree
from shapely.geometry import Point, Polygon, MultiPolygon, shape as shp_shape
from shapely.ops import orient

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_DATA = ROOT.parent / "Data"
OUT = ROOT / "web" / "data"

FLOOR_HEIGHT_M = 3.0
MAX_SNAP_M = 40.0          # най-далечна сграда, към която се „залепва“ точка извън контур
RELIGIOUS_SNAP_M = 80.0    # за религиозни сгради допускаме по-голямо разстояние
CONTEXT_RADIUS_M = 220.0   # околни сгради за контекст
RELIGIOUS = "Култова, религиозна сграда"

# Възможни имена на поле за височина на етаж (в КАИС към 12.2026 няма такова поле).
FLOOR_HEIGHT_FIELDS = ("flrheight", "floorhgt", "flr_h", "floor_h", "visetaj", "h_floor")

STATS: dict = {}

FAITHS = {"orthodox": "Православен храм", "catholic": "Католически храм", "islam": "Джамия", "jewish": "Синагога"}


def faith_of(name: str) -> str:
    """Вероизповедание по името на обекта (за филтъра и цвета на картата)."""
    n = name.lower()
    if "джамия" in n:
        return "islam"
    if "синагога" in n:
        return "jewish"
    if "католическ" in n:
        return "catholic"
    return "orthodox"

LAYERS = {
    "hramove": {"title": "Храмове", "file": "hramove.geojson"},
}


def load_buildings(kais: Path):
    import shapefile  # pyshp

    files = sorted(kais.glob("*/*_сгради.shp"))
    if not files:
        sys.exit(f"Няма файлове *_сгради.shp в {kais}")
    prj = files[0].with_suffix(".prj").read_text(encoding="utf-8", errors="ignore")
    geoms, attrs, seen = [], [], set()
    for f in files:
        r = shapefile.Reader(str(f), encoding="utf-8")
        names = [x[0] for x in r.fields[1:]]
        district = f.parent.name
        for sr in r.iterShapeRecords():
            rec = dict(zip(names, sr.record))
            key = rec.get("cadnum") or f"{f.name}:{len(geoms)}"
            if key in seen:  # една и съща сграда в два файла
                continue
            try:
                g = shp_shape(sr.shape.__geo_interface__)
            except Exception:
                continue
            if g.is_empty:
                continue
            if not g.is_valid:
                g = g.buffer(0)
            seen.add(key)
            rec["_district"] = district
            rec["_source"] = f"{district}/{f.name}"
            geoms.append(g)
            attrs.append(rec)
    print(f"Сгради: {len(geoms)} от {len(files)} файла")
    STATS.update(buildings=len(geoms), files=len(files))
    return geoms, attrs, CRS.from_wkt(prj)


def floor_height(rec: dict):
    for k in FLOOR_HEIGHT_FIELDS:
        v = rec.get(k)
        if isinstance(v, (int, float)) and v > 0:
            return float(v), f"поле {k}"
    return FLOOR_HEIGHT_M, "по подразбиране"


def height_of(rec: dict):
    floors = rec.get("flrcount")
    floors_known = isinstance(floors, (int, float)) and floors > 0
    n = int(round(floors)) if floors_known else 1
    fh, fh_src = floor_height(rec)
    return {
        "floors": n,
        "floorsKnown": floors_known,
        "floorHeight": fh,
        "floorHeightSource": fh_src,
        "height": round(n * fh, 2),
    }


def largest_polygon(g):
    if isinstance(g, MultiPolygon):
        return max(g.geoms, key=lambda p: p.area)
    return g


def rings_of(poly: Polygon):
    poly = orient(poly, sign=1.0)  # външен контур CCW, дупки CW
    return [list(poly.exterior.coords)] + [list(i.coords) for i in poly.interiors]


def to_lonlat(rings, tr_inv, nd=7):
    out = []
    for ring in rings:
        xs, ys = zip(*[(c[0], c[1]) for c in ring])
        lon, lat = tr_inv.transform(xs, ys)
        out.append([[round(a, nd), round(b, nd)] for a, b in zip(lon, lat)])
    return out


def to_local(rings, cx, cy):
    return [[[round(x - cx, 2), round(y - cy, 2)] for x, y, *_ in ring] for ring in rings]


_CONFUSABLES = str.maketrans({"Κ": "К", "Α": "А", "Ε": "Е", "Ο": "О", "Ρ": "Р", "Τ": "Т", "Μ": "М", "Η": "Н"})
_STOP = {"ул", "бул", "пл", "гр", "софия", "район", "кв", "жк", "княз", "княгиня", "цар", "св", "свети", "света"}


def _addr_tokens(s: str):
    s = (s or "").translate(_CONFUSABLES).lower()
    words = set(w for w in re.findall(r"[а-яa-z]+", s) if len(w) >= 3 and w not in _STOP)
    nums = re.findall(r"\d+", s)
    return words, nums


def address_match(obj_addr: str, bld_addr: str) -> bool:
    """Улица + номер от адреса на обекта се срещат в адреса на сградата в кадастъра."""
    ow, on = _addr_tokens(obj_addr)
    bw, bn = _addr_tokens(bld_addr)
    if not ow or not on:
        return False
    return bool(ow & bw) and on[-1] in bn


def match(pt: Point, addr: str, tree: STRtree, geoms, attrs):
    """Ред на критериите:
    1) точката е в религиозна сграда;
    2) религиозна сграда до RELIGIOUS_SNAP_M със съвпадащ адрес (улица + номер) – най-голямата;
    3) религиозна сграда до 15 м (точката е леко изместена или е в подлез/двор);
    4) точката е в друга сграда;
    5) най-близка сграда до MAX_SNAP_M.
    """
    rel = lambda i: attrs[i].get("functype") == RELIGIOUS
    hits = list(tree.query(pt, predicate="intersects"))
    inside_rel = sorted((i for i in hits if rel(i)), key=lambda i: geoms[i].area)
    if inside_rel:
        return inside_rel[0], "inside", 0.0
    near = [(geoms[i].distance(pt), int(i)) for i in tree.query(pt.buffer(RELIGIOUS_SNAP_M))]
    near = [(d, i) for d, i in near if d <= RELIGIOUS_SNAP_M]
    by_addr = [(geoms[i].area, d, i) for d, i in near if rel(i) and address_match(addr, attrs[i].get("immaddr"))]
    if by_addr:
        _, d, i = max(by_addr)
        return i, "address", round(d, 1)
    close_rel = sorted((d, i) for d, i in near if rel(i) and d <= 15.0)
    if close_rel:
        d, i = close_rel[0]
        return i, "nearest", round(d, 1)
    if hits:
        hits.sort(key=lambda i: geoms[i].area)
        return int(hits[0]), "inside", 0.0
    close = sorted((d, i) for d, i in near if d <= MAX_SNAP_M)
    if close:
        d, i = close[0]
        return i, "nearest", round(d, 1)
    return None, "none", None


def build_layer(layer_id, cfg, data_dir, geoms, attrs, tree, tr, tr_inv):
    src = json.loads((data_dir / "Layers" / cfg["file"]).read_text(encoding="utf-8"))
    features, context_ids, log = [], set(), []
    for idx, f in enumerate(src["features"]):
        if not f.get("geometry") or f["geometry"]["type"] != "Point":
            continue
        lon, lat = f["geometry"]["coordinates"][:2]
        x, y = tr.transform(lon, lat)
        pt = Point(x, y)
        bi, method, dist = match(pt, (f.get("properties") or {}).get("address", ""), tree, geoms, attrs)
        props = dict(f.get("properties") or {})
        item = {
            "id": f.get("id", idx),
            "name": props.get("name", ""),
            "faith": faith_of(props.get("name", "")),
            "address": props.get("address", ""),
            "description": props.get("description", ""),
            "history": props.get("historical_information", ""),
            "url": f.get("source_url") or props.get("source_url", ""),
            "lon": lon,
            "lat": lat,
            "match": {"method": method, "distance": dist},
            "building": None,
        }
        if bi is not None:
            poly = largest_polygon(geoms[bi])
            c = poly.centroid
            rings = rings_of(poly)
            rec = attrs[bi]
            item["building"] = {
                "cadnum": rec.get("cadnum"),
                "functype": rec.get("functype"),
                "proptype": rec.get("proptype"),
                "address": rec.get("immaddr"),
                "district": rec.get("regname") or rec.get("_district"),
                "area": round(poly.area, 1),
                "source": rec.get("_source"),
                **height_of(rec),
                "centroid": [round(v, 7) for v in tr_inv.transform(c.x, c.y)],
                "rings": to_lonlat(rings, tr_inv),
                "local": to_local(rings, c.x, c.y),
            }
            for j in tree.query(pt.buffer(CONTEXT_RADIUS_M)):
                if j != bi:
                    context_ids.add(int(j))
            context_ids.discard(int(bi))
        features.append(item)
        b = item["building"]
        log.append(
            f"  {item['name'][:55]:55} | {method:7} {'' if dist in (None, 0.0) else str(dist) + ' м':>7} | "
            + (f"{b['cadnum']} · {b['floors']} ет. → {b['height']} м · {b['functype']}" if b else "НЯМА СГРАДА")
        )

    # контекстни сгради: lon/lat контур + височина (без сградите на самите обекти)
    own = {f["building"]["cadnum"] for f in features if f["building"]}
    ctx = []
    for j in sorted(context_ids):
        rec = attrs[j]
        if rec.get("cadnum") in own:
            continue
        poly = largest_polygon(geoms[j]).simplify(0.2)
        if poly.is_empty or poly.area < 8:
            continue
        h = height_of(rec)
        ctx.append({
            "h": h["height"],
            "f": h["floors"],
            "t": rec.get("functype") or "",
            "r": to_lonlat(rings_of(poly), tr_inv, nd=6),
        })

    OUT.mkdir(parents=True, exist_ok=True)
    meta = {
        "layer": layer_id,
        "title": cfg["title"],
        "source": src.get("source", ""),
        "buildingsSource": "КАИС / АГКК, Open Data (kais.cadastre.bg)",
        "floorHeightDefault": FLOOR_HEIGHT_M,
        "count": len(features),
        "matched": sum(1 for f in features if f["building"]),
        "buildingsScanned": STATS.get("buildings"),
        "buildingFiles": STATS.get("files"),
        "contextRadius": CONTEXT_RADIUS_M,
    }
    (OUT / f"{layer_id}.json").write_text(
        json.dumps({"meta": meta, "features": features}, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )
    (OUT / f"{layer_id}_context.json").write_text(
        json.dumps(ctx, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
    )
    print(f"\n[{cfg['title']}] {meta['matched']}/{meta['count']} свързани със сграда, {len(ctx)} контекстни сгради")
    print("\n".join(log))


def _fmt_int(n):
    return f"{n:,}".replace(",", " ")


def _fmt_num(x):
    return f"{x:g}".replace(".", ",")


def render_html(layer_id):
    """Вписва регистъра, числата и методите в web/index.html (работи и без JavaScript)."""
    page = ROOT / "web" / "index.html"
    if not page.exists():
        return
    d = json.loads((OUT / f"{layer_id}.json").read_text(encoding="utf-8"))
    feats = sorted(d["features"], key=lambda f: re.sub(r"[„“\"]", "", f["name"]).lower())
    rows = []
    for f in feats:
        b = f["building"]
        faith = f.get("faith") or faith_of(f["name"])
        rows.append(
            f'<li class="index__row"><button class="index__btn" type="button" data-id="{f["id"]}">'
            f'<span class="index__name">{esc(f["name"])}</span>'
            f'<span class="index__meta">{esc(f["address"])}</span>'
            f'<span class="tag tag--{faith}">{FAITHS[faith]}</span>'
            f'<span class="index__go">Покажи на картата</span></button></li>'
        )
    faiths = {f.get("faith") or faith_of(f["name"]) for f in d["features"]}
    # в центъра: най-близкият до пл. „Св. Неделя“ храм от всяко вероизповедание
    def dist(a, b):
        k = math.cos(math.radians(a[1]))
        return math.hypot((a[0] - b[0]) * 111320 * k, (a[1] - b[1]) * 110574)
    center = (23.3215, 42.6965)
    nearest = [min((f for f in d["features"] if (f.get("faith") or faith_of(f["name"])) == fa), key=lambda f: dist((f["lon"], f["lat"]), center)) for fa in faiths]
    spread = max(dist((a["lon"], a["lat"]), (b["lon"], b["lat"])) for a in nearest for b in nearest)
    cells = [
        (len(d["features"]), "храма на картата", " figure--accent"),
        (len(faiths), "вероизповедания", ""),
        (f"{math.ceil(spread / 50) * 50} м", "делят техните храмове в центъра", ""),
    ]
    nl = chr(10)
    figures = "".join(
        f'{nl}        <div class="figures__cell"><span class="figure{c}">{v}</span><span class="figures__label">{t}</span></div>'
        for v, t, c in cells
    ) + nl + "      "
    cnt = {k: sum(1 for f in d["features"] if f["match"]["method"] == k) for k in ("inside", "address", "nearest", "none")}
    counts = f'{cnt["inside"]} в контура, {cnt["address"]} по адрес, {cnt["nearest"]} най-близки' + (f', {cnt["none"]} без сграда' if cnt["none"] else "")
    # авторите и лицензите на снимките (от scripts/fetch_wikidata.py)
    credits = ""
    wiki_path = OUT / f"{layer_id}_wiki.json"
    if wiki_path.exists():
        wiki = json.loads(wiki_path.read_text(encoding="utf-8"))
        names = {str(f["id"]): f["name"] for f in d["features"]}
        items = []
        for tid, rec in sorted(wiki.items(), key=lambda kv: names.get(kv[0], "")):
            ph = rec.get("photo")
            if not ph or not ph.get("src"):
                continue
            who = esc(ph.get("author") or "автор неизвестен")
            lic = esc(ph.get("license") or "")
            items.append(f'<li>{esc(names.get(tid, tid))}: <a href="{esc(ph["page"])}" target="_blank" rel="noopener">{who}</a>{", " + lic if lic else ""}, Wikimedia Commons</li>')
        credits = nl + "              " + (nl + "              ").join(items) + nl + "            "
    html = page.read_text(encoding="utf-8")
    reg = nl + "          " + (nl + "          ").join(rows) + nl + "          "
    for key, val in (("register", reg), ("figures", figures), ("counts", counts), ("credits", credits)):
        html = re.sub(rf"<!--gen:{key}-->.*?<!--/gen:{key}-->", lambda _m: f"<!--gen:{key}-->{val}<!--/gen:{key}-->", html, flags=re.S)
    page.write_text(html, encoding="utf-8")
    print(f"index.html: {len(rows)} реда в регистъра")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", type=Path, default=DEFAULT_DATA)
    ap.add_argument("--html-only", action="store_true", help="само пренаписва index.html от готовите JSON")
    args = ap.parse_args()
    if args.html_only:
        render_html("hramove")
        return
    geoms, attrs, crs = load_buildings(args.data / "KAIS")
    tree = STRtree(geoms)
    tr = Transformer.from_crs("EPSG:4326", crs, always_xy=True)
    tr_inv = Transformer.from_crs(crs, "EPSG:4326", always_xy=True)
    for lid, cfg in LAYERS.items():
        build_layer(lid, cfg, args.data, geoms, attrs, tree, tr, tr_inv)
    render_html("hramove")


if __name__ == "__main__":
    main()
