"""Подготвя линиите, спирките и трасетата на курсовете от официалния статичен GTFS архив на ЦГМ.

    python scripts/build_transport.py gtfs-static.zip

В GTFS трасетата (shapes) на автобусите и тролеите минават по дясната лента на истинската улица,
средно на 4–6 м вдясно от оста ѝ в OpenStreetMap. Подложката рисува улиците по оста и отблизо
по-тесни от истинските, затова там колата изглежда до улицата. Скриптът нагласява всяко трасе по
осите в OSM: автобусите и тролеите минават по улиците, на двупосочните с 1,3 м вдясно, за да се
разминават насрещните, а трамваите по релсите. Метрото остава по GTFS.

Пътищата и релсите се теглят веднъж от Overpass в out/transport-osm-<заявка>.json (папката не се
качва). С --osm се посочва друг файл, а с --refresh-osm се теглят отново. При нов GTFS архив пусни скрипта отново; той печата колко от трасетата
са намерили улица и кои се отклоняват повече от очакваното.

Изход в web/data/transport/:
  network.json   линиите и спирките
  <вид>.json     bus, trolley, tram и metro: трасетата по shape_id като кодирана линия
                 (Google polyline с точност 1e-6) и кои трасета има всяка линия
"""
import argparse
import csv
import hashlib
import heapq
import io
import json
import math
import time
import urllib.error
import urllib.parse
import urllib.request
from collections import defaultdict
from pathlib import Path
from zipfile import ZipFile

import numpy as np
import shapely
from shapely import STRtree, linestrings, points

from safe_write import dumps, write_all

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "web/data/transport"
OSM_CACHE = ROOT / "out/transport-osm.json"
PORTAL = "https://urbandata.sofia.bg/dataset/gtfs-static"
FEED = "https://gtfs.sofiatraffic.bg/api/v1/static"
MODES = {"0": "tram", "1": "metro", "3": "bus", "11": "trolley"}
OVERPASS = "https://overpass-api.de/api/interpreter"
UA = {"User-Agent": "sofia-tourism-map/1.0 (static site build script)"}
ROADS = ("motorway|motorway_link|trunk|trunk_link|primary|primary_link|secondary|secondary_link|tertiary|"
         "tertiary_link|unclassified|residential|living_street|service|busway|bus_guideway|road")

STEP = 5.0  # м между точките на трасето, за които се търси ос
# radius: докъде се търси ос; side и spread: къде е трасето от GTFS спрямо оста (м вдясно) и разсейването;
# right: колко вдясно от оста на двупосочна улица минава колата; turn: радиус на завоя на кръстовище.
SNAP = {
    "bus": dict(net="road", radius=22.0, side=4.2, spread=3.0, right=1.3, turn=10.0),
    "trolley": dict(net="road", radius=22.0, side=4.2, spread=3.0, right=1.3, turn=10.0),
    # Част от трамвайните трасета (линия 22) в GTFS минават по платното до релсите, на 15 м от тях.
    "tram": dict(net="tram", radius=25.0, side=0.0, spread=2.5, right=0.0, turn=0.0),
}
CANDIDATES = 8

# Местна равнина в метри: достатъчно точна за града, а обратното преобразуване е точно.
LON0, LAT0 = 23.32, 42.69
KX, KY = 111320.0 * math.cos(math.radians(LAT0)), 110574.0


def to_xy(coords):
    a = np.asarray(coords, dtype=float)
    return np.column_stack(((a[:, 0] - LON0) * KX, (a[:, 1] - LAT0) * KY))


def to_lonlat(xy):
    return [(round(LON0 + x / KX, 6), round(LAT0 + y / KY, 6)) for x, y in xy]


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


def encode(coords):
    """Google polyline (ширина, после дължина) с точност 1e-6."""
    out, last = [], (0, 0)
    for lon, lat in coords:
        here = (round(lat * 1e6), round(lon * 1e6))
        for value in (here[0] - last[0], here[1] - last[1]):
            value = ~(value << 1) if value < 0 else value << 1
            while value >= 0x20:
                out.append(chr((0x20 | (value & 0x1F)) + 63))
                value >>= 5
            out.append(chr(value + 63))
        last = here
    return "".join(out)


# ---------- геометрия ----------

def length(xy):
    return float(np.hypot(*np.diff(xy, axis=0).T).sum()) if len(xy) > 1 else 0.0


def dedupe(xy, eps=0.05):
    keep = [0]
    for i in range(1, len(xy)):
        if np.hypot(*(xy[i] - xy[keep[-1]])) > eps:
            keep.append(i)
    return xy[keep]


def simplify(xy, tolerance, fixed=()):
    """Douglas–Peucker; връща индексите на запазените точки. fixed се пазят винаги."""
    n = len(xy)
    if n < 3:
        return list(range(n))
    keep = np.zeros(n, bool)
    keep[[0, n - 1]] = True
    keep[list(fixed)] = True
    anchors = np.flatnonzero(keep)
    stack = list(zip(anchors[:-1], anchors[1:]))
    while stack:
        a, b = stack.pop()
        if b - a < 2:
            continue
        p, q = xy[a], xy[b]
        d = q - p
        L = math.hypot(*d)
        seg = xy[a + 1:b] - p
        dist = np.abs(seg[:, 0] * d[1] - seg[:, 1] * d[0]) / L if L > 1e-9 else np.hypot(*seg.T)
        k = int(np.argmax(dist))
        if dist[k] > tolerance:
            keep[a + 1 + k] = True
            stack += [(a, a + 1 + k), (a + 1 + k, b)]
    return list(np.flatnonzero(keep))


def densify(xy, step):
    """Точки през step метра по линията и посоката на движение във всяка."""
    seg = np.diff(xy, axis=0)
    seglen = np.hypot(*seg.T)
    cum = np.concatenate(([0.0], np.cumsum(seglen)))
    total = cum[-1]
    n = max(2, int(math.ceil(total / step)) + 1)
    s = np.linspace(0.0, total, n)
    x, y = np.interp(s, cum, xy[:, 0]), np.interp(s, cum, xy[:, 1])
    ahead = np.interp(np.minimum(s + step, total), cum, xy[:, 0]), np.interp(np.minimum(s + step, total), cum, xy[:, 1])
    behind = np.interp(np.maximum(s - step, 0), cum, xy[:, 0]), np.interp(np.maximum(s - step, 0), cum, xy[:, 1])
    d = np.column_stack((ahead[0] - behind[0], ahead[1] - behind[1]))
    d /= np.maximum(np.hypot(*d.T), 1e-9)[:, None]
    return np.column_stack((x, y)), d


def fillet(xy, values, radius):
    """Заобля чупките с дъга; стойностите (отместването) се пренасят по дължината."""
    if radius <= 0 or len(xy) < 3:
        return xy, values
    out, vals = [xy[0]], [values[0]]
    for i in range(1, len(xy) - 1):
        a, b, c = xy[i - 1], xy[i], xy[i + 1]
        u, w = b - a, c - b
        lu, lw = math.hypot(*u), math.hypot(*w)
        if lu < 1e-6 or lw < 1e-6:
            continue
        u, w = u / lu, w / lw
        angle = math.acos(max(-1.0, min(1.0, float(u @ w))))
        if angle < math.radians(8):
            out.append(b); vals.append(values[i])
            continue
        tangent = min(radius * math.tan(angle / 2), 0.45 * lu, 0.45 * lw)
        r = tangent / math.tan(angle / 2)
        start, end = b - u * tangent, b + w * tangent
        side = math.copysign(1.0, u[0] * w[1] - u[1] * w[0])
        centre = start + side * np.array([-u[1], u[0]]) * r
        a0 = math.atan2(*(start - centre)[::-1])
        a1 = math.atan2(*(end - centre)[::-1])
        sweep = (a1 - a0 + math.pi) % (2 * math.pi) - math.pi
        steps = max(2, int(abs(sweep) * r / 1.5) + 1)
        va = values[i - 1] + (values[i] - values[i - 1]) * (1 - tangent / lu)
        vb = values[i] + (values[i + 1] - values[i]) * (tangent / lw)
        for k in range(steps + 1):
            t = k / steps
            phi = a0 + sweep * t
            out.append(centre + r * np.array([math.cos(phi), math.sin(phi)]))
            vals.append(va + (vb - va) * t)
    out.append(xy[-1]); vals.append(values[-1])
    return np.array(out), np.array(vals)


def offset(xy, values):
    """Измества всяка точка надясно по посоката на движение (стойност в метри)."""
    if not np.any(values):
        return xy
    seg = np.diff(xy, axis=0)
    seg /= np.maximum(np.hypot(*seg.T), 1e-9)[:, None]
    tangent = np.vstack((seg[:1], seg[:-1] + seg[1:], seg[-1:]))
    tangent /= np.maximum(np.hypot(*tangent.T), 1e-9)[:, None]
    right = np.column_stack((tangent[:, 1], -tangent[:, 0]))
    return xy + right * values[:, None]


def deviation(path, reference):
    """Колко далеч е новото трасе от суровото: 95-ият процентил и най-голямото, м."""
    d = shapely.distance(points(path), linestrings(reference))
    return float(np.percentile(d, 95)), float(d.max())


# ---------- OSM ----------

def osm_query(bbox):
    s, w, n, e = bbox
    return (f'[out:json][timeout:400][bbox:{s:.4f},{w:.4f},{n:.4f},{e:.4f}];'
            f'(way[railway=tram];way[highway~"^({ROADS})$"];);out body geom qt;')


def check_osm(data, bbox):
    """Прочетеният отговор на Overpass, ако е цял: има улици и релси и те покриват обхвата на трасетата."""
    try:
        value = json.loads(data)
    except ValueError as error:
        raise ValueError("отговорът не е JSON") from error
    if not isinstance(value, dict) or not value.get("elements"):
        raise ValueError("няма елементи")
    if value.get("remark"):  # Overpass връща 200 и при изтекло време, с обяснение тук
        raise ValueError(f"непълен отговор: {value['remark']}")
    ways = [e for e in value["elements"] if e.get("type") == "way" and e.get("geometry")]
    if not any(e.get("tags", {}).get("railway") == "tram" for e in ways) or not any("highway" in e.get("tags", {}) for e in ways):
        raise ValueError("липсват улици или релси")
    points = [p for e in ways for p in e["geometry"] if p]
    lat, lon = [p["lat"] for p in points], [p["lon"] for p in points]
    s, w, n, e = bbox
    slack = 0.02  # в края на обхвата може да няма път; около 2 км
    if min(lat) > s + slack or min(lon) > w + slack or max(lat) < n - slack or max(lon) < e - slack:
        raise ValueError("данните не покриват целия обхват на трасетата")
    return value


def fetch_osm(bbox, path, tries=3, wait=30):
    """Тегли улиците и релсите. Файлът се сменя само с проверен отговор."""
    print(f"Overpass: пътища и релси в {', '.join(f'{v:.3f}' for v in bbox)} → {path}")
    body = urllib.parse.urlencode({"data": osm_query(bbox)}).encode()
    for attempt in range(1, tries + 1):
        pause = wait * attempt
        try:
            request = urllib.request.Request(OVERPASS, data=body, headers=UA)
            with urllib.request.urlopen(request, timeout=600) as response:
                data = response.read()
            check_osm(data, bbox)
            write_all({path: data})
            return
        except urllib.error.HTTPError as error:
            if error.code not in (429, 502, 503, 504) or attempt == tries:
                raise
            retry = error.headers.get("Retry-After", "")
            pause = min(int(retry), 600) if retry.isdigit() else pause
            print(f"  HTTP {error.code}, нов опит след {pause} s")
        except (ValueError, urllib.error.URLError, TimeoutError) as error:
            if attempt == tries:
                raise
            print(f"  {error}, нов опит след {pause} s")
        time.sleep(pause)


def osm_cache(bbox):
    """Файлът за точно тази заявка: при друг обхват или други видове пътища е друг."""
    return OSM_CACHE.with_name(f"transport-osm-{hashlib.sha256(osm_query(bbox).encode()).hexdigest()[:12]}.json")


def oneway(tags):
    """1 по посоката на линията в OSM, -1 срещу нея, 0 двупосочна (и когато автобусите минават и в двете посоки)."""
    if tags.get("oneway:bus") == "no" or tags.get("oneway:psv") == "no" or tags.get("busway") == "opposite_lane":
        return 0
    value = tags.get("oneway")
    if value in ("yes", "1", "true"):
        return 1
    if value == "-1":
        return -1
    if value == "no":
        return 0
    if tags.get("junction") in ("roundabout", "circular") or tags.get("highway") in ("motorway", "motorway_link"):
        return 1
    return 0


class Network:
    """Осите на една мрежа (улици или релси): отсечките с индекс, възлите на всеки път и графът по
    възлите (с посоката на еднопосочните), за да се мине от път на път през кръстовището."""

    def __init__(self, ways):
        a, b, way, start, na, nb = [], [], [], [], [], []
        self.oneway, self.coords, self.cum, self.nodes, self.closed = [], [], [], [], []
        self.adj = defaultdict(list)
        self.at = {}
        for w in ways:
            xy, ids, one = w["xy"], w["nodes"], w["oneway"]
            index = len(self.oneway)
            self.oneway.append(one)
            cum = np.concatenate(([0.0], np.cumsum(np.hypot(*np.diff(xy, axis=0).T))))
            self.coords.append(xy)
            self.cum.append(cum)
            self.nodes.append(ids)
            self.closed.append(len(ids) > 2 and ids[0] == ids[-1])
            for k in range(len(xy) - 1):
                self.at[ids[k]] = xy[k]
                step = cum[k + 1] - cum[k]
                if step < 1e-3:
                    continue
                a.append(xy[k]); b.append(xy[k + 1]); way.append(index); start.append(cum[k])
                na.append(ids[k]); nb.append(ids[k + 1])
                if one >= 0:
                    self.adj[ids[k]].append((ids[k + 1], step))
                if one <= 0:
                    self.adj[ids[k + 1]].append((ids[k], step))
            self.at[ids[-1]] = xy[-1]
        self.a, self.b = np.array(a), np.array(b)
        self.way, self.start = np.array(way), np.array(start)
        self.na, self.nb = np.array(na, dtype=np.int64), np.array(nb, dtype=np.int64)
        self.length = np.hypot(*(self.b - self.a).T)
        self.tree = STRtree(linestrings(np.stack((self.a, self.b), axis=1)))
        self.count = len(self.oneway)
        self.total = np.array([c[-1] for c in self.cum])
        self.closed = np.array(self.closed)
        # Двойките пътища с общ възел, като сортирани числа wa * M + wb (и в двата реда).
        by_node = defaultdict(set)
        for index, ids in enumerate(self.nodes):
            for node in ids:
                by_node[node].add(index)
        pairs = {wa * self.count + wb for ways_at in by_node.values() if len(ways_at) > 1
                 for wa in ways_at for wb in ways_at if wa != wb}
        self.pairs = np.array(sorted(pairs), dtype=np.int64)

    def linked(self, wa, wb):
        """Матрица: пътищата wa[x] и wb[y] имат общ възел."""
        keys = wa[:, None].astype(np.int64) * self.count + wb[None, :]
        at = np.minimum(np.searchsorted(self.pairs, keys), len(self.pairs) - 1)
        return self.pairs[at] == keys

    def along(self, seg, foot):
        """Разстоянието от началото на пътя до проекцията върху отсечката seg."""
        return float(self.start[seg] + math.hypot(*(np.asarray(foot) - self.a[seg])))

    def near(self, w, value, around):
        """value по път w, а при затворен път с цяла обиколка напред или назад, най-близо до around."""
        if not self.closed[w]:
            return value
        loop = self.total[w]
        return value + round((around - value) / loop) * loop

    def vertices(self, w, a1, a2):
        """Върховете на път w строго между разстоянията a1 и a2 по него, в реда от a1 към a2.
        При затворен път разстоянията може да са извън [0, дължина): броят се през началото."""
        cum, xy = self.cum[w], self.coords[w]
        lo, hi = min(a1, a2), max(a1, a2)
        if self.closed[w]:
            loop = self.total[w]
            shift = math.floor(lo / loop) * loop
            lo, hi = lo - shift, hi - shift
            laps = int(hi // loop) + 1
            cum = np.concatenate([cum] + [cum[1:] + loop * k for k in range(1, laps + 1)])
            xy = np.concatenate([xy] + [xy[1:]] * laps)
        index = np.flatnonzero((cum > lo + 0.3) & (cum < hi - 0.3))
        return xy[index if a2 >= a1 else index[::-1]]

    def node_along(self, w, node, around):
        """Разстоянието по път w до възела node, най-близкото до around (възелът може да е два пъти)."""
        options = [self.near(w, self.cum[w][k], around) for k, n in enumerate(self.nodes[w]) if n == node]
        return min(options, key=lambda v: abs(v - around)) if options else None

    def route(self, start, goal, limit):
        """Най-краткият път по графа от възел start до goal, не по-дълъг от limit м; списък от възли."""
        if start == goal:
            return [start]
        best, prev, heap = {start: 0.0}, {}, [(0.0, start)]
        while heap:
            d, node = heapq.heappop(heap)
            if node == goal:
                break
            if d > best[node]:
                continue
            for other, step in self.adj.get(node, ()):
                nd = d + step
                if nd <= limit and nd < best.get(other, math.inf):
                    best[other], prev[other] = nd, node
                    heapq.heappush(heap, (nd, other))
        if goal not in best:
            return None
        path = [goal]
        while path[-1] != start:
            path.append(prev[path[-1]])
        return path[::-1]


def networks(osm_path):
    elements = json.loads(osm_path.read_text(encoding="utf-8"))["elements"]
    road, tram = [], []
    for e in elements:
        tags, geometry = e.get("tags", {}), e.get("geometry")
        if e.get("type") != "way" or not geometry or len(geometry) < 2 or None in geometry:
            continue
        xy = to_xy([(p["lon"], p["lat"]) for p in geometry])
        if tags.get("railway") == "tram":
            tram.append(dict(xy=xy, nodes=e["nodes"], oneway=0))
        elif tags.get("highway"):
            road.append(dict(xy=xy, nodes=e["nodes"], oneway=oneway(tags)))
    return {"road": Network(road), "tram": Network(tram)}


# ---------- нагласяне ----------

def unreverse(xy, longest=60.0):
    """Маха връщанията напред-назад в трасето от GTFS (рамо до longest м): при сглобяването на
    отсечките от спирка до спирка трасето понякога отива малко след спирката и се връща."""
    for _ in range(100):
        if len(xy) < 3:
            break
        u, w = xy[1:-1] - xy[:-2], xy[2:] - xy[1:-1]
        lu, lw = np.hypot(*u.T), np.hypot(*w.T)
        cos = np.einsum("ij,ij->i", u, w) / np.maximum(lu * lw, 1e-9)
        tips = np.flatnonzero((cos < -0.9) & (np.minimum(lu, lw) <= longest)) + 1
        if not tips.size:
            break
        keep = np.ones(len(xy), bool)
        keep[tips[np.concatenate(([True], np.diff(tips) > 1))]] = False
        xy = dedupe(xy[keep], 0.5)
    return xy


def candidates(net, samples, heading, rule):
    """За всяка точка до CANDIDATES оси, като масиви: цена, път, разстояние по пътя, посока, проекция."""
    found = [None] * len(samples)
    todo = np.arange(len(samples))
    # Второ, по-широко търсене за точките без ос наблизо: извън града трасетата в GTFS са груби
    # (точки през 80 м) и режат завоите на пътя с 25–40 м.
    for radius in (rule["radius"], 2.5 * rule["radius"]):
        if todo.size:
            fill(found, net, samples, heading, rule, todo, radius)
            todo = np.array([k for k in todo if found[k] is None], dtype=int)
    return found


def fill(found, net, samples, heading, rule, todo, radius):
    pairs = net.tree.query(points(samples[todo]), predicate="dwithin", distance=radius)
    if not pairs.size:
        return
    i, j = todo[pairs[0]], pairs[1]
    a, ab, L = net.a[j], net.b[j] - net.a[j], net.length[j]
    u = ab / L[:, None]
    t = np.clip(np.einsum("ij,ij->i", samples[i] - a, ab) / L ** 2, 0, 1)
    foot = a + ab * t[:, None]
    vec = samples[i] - foot
    dot = np.einsum("ij,ij->i", u, heading[i])
    one = np.asarray(net.oneway)[net.way[j]]
    sense = np.where(one == 0, np.sign(dot), one).astype(float)
    ok = (np.abs(dot) > 0.5) & (sense * dot > 0)
    tau = u * sense[:, None]
    right = tau[:, 1] * vec[:, 0] - tau[:, 0] * vec[:, 1]
    cost = ((right - rule["side"]) / rule["spread"]) ** 2
    i, j, t, foot, sense, cost = i[ok], j[ok], t[ok], foot[ok], sense[ok], cost[ok]
    order = np.lexsort((cost, i))
    i, j, t, foot, sense, cost = i[order], j[order], t[order], foot[order], sense[order], cost[order]
    bounds = np.flatnonzero(np.diff(i)) + 1
    for part in np.split(np.arange(len(i)), bounds):
        if not len(part):
            continue
        part = part[:CANDIDATES]
        seg = j[part]
        found[i[part[0]]] = dict(cost=cost[part], seg=seg, way=net.way[seg], sense=sense[part],
                                 along=net.start[seg] + t[part] * net.length[seg], foot=foot[part])


def viterbi(net, found):
    """Най-евтината поредица от оси: близо до трасето, без скокове между несвързани улици.
    Връща за всяка точка (отсечка, проекция, посока по пътя) или None, ако наблизо няма ос."""
    n = len(found)
    choice = [None] * n
    i = 0
    while i < n:
        if found[i] is None:
            i += 1
            continue
        end = i
        while end + 1 < n and found[end + 1] is not None:
            end += 1
        costs = found[i]["cost"].copy()
        back = []
        for k in range(i + 1, end + 1):
            prev, cur = found[k - 1], found[k]
            same = prev["way"][:, None] == cur["way"][None, :]
            progress = (cur["along"][None, :] - prev["along"][:, None]) * cur["sense"][None, :]
            # По затворен път (кръгово) напредъкът се брои през началото му.
            loop = net.total[prev["way"]][:, None]
            progress = np.where(same & net.closed[prev["way"]][:, None],
                                np.mod(progress + loop / 2, loop) - loop / 2, progress)
            gap = np.hypot(cur["foot"][None, :, 0] - prev["foot"][:, None, 0],
                           cur["foot"][None, :, 1] - prev["foot"][:, None, 1])
            step = np.where(same, progress, gap)
            move = 0.5 * ((step - STEP) / STEP) ** 2
            move += np.where(same & ((progress < -2) | (prev["sense"][:, None] != cur["sense"][None, :])), 10.0, 0.0)
            move += np.where(same, 0.0, np.where(net.linked(prev["way"], cur["way"]), 2.5, 12.0))
            total = costs[:, None] + move
            best = np.argmin(total, axis=0)
            back.append(best)
            costs = total[best, np.arange(len(best))] + cur["cost"]
        pick = int(np.argmin(costs))
        for k in range(end, i - 1, -1):
            choice[k] = pick_of(found[k], pick)
            if k > i:
                pick = int(back[k - i - 1][pick])
        i = end + 1
    return choice


def pick_of(f, index):
    return int(f["seg"][index]), f["foot"][index], int(f["sense"][index])


def detours(net, found, choice, longest=8):
    """Кратко отбиване в пресечна улица (A → B → C до 40 м, където A и C са една улица или се
    свързват направо) е шум от кръстовището: точките минават по A или C, ако са сред осите им."""
    way = [None if c is None else net.way[c[0]] for c in choice]
    for _ in range(3):
        changed = False
        k = 1
        while k < len(way):
            if way[k] is None or way[k - 1] is None or way[k] == way[k - 1]:
                k += 1
                continue
            end = k
            while end < len(way) and way[end] == way[k]:
                end += 1
            before, after = way[k - 1], way[end] if end < len(way) else None
            direct = after is not None and (after == before or net.linked(np.array([before]), np.array([after]))[0, 0])
            if direct and end - k <= longest:
                for m in range(k, end):
                    options = np.flatnonzero((found[m]["way"] == before) | (found[m]["way"] == after))
                    if options.size:
                        best = options[np.argmin(found[m]["cost"][options])]
                        choice[m] = pick_of(found[m], best)
                        way[m] = int(found[m]["way"][best])
                        changed = True
            k = end
        if not changed:
            break
    return choice


def runs_of(net, choice):
    """Поредните точки по един и същи път в една посока. Проекция, която се връща назад по пътя,
    се пропуска: колата не се връща."""
    runs = []
    for k, c in enumerate(choice):
        if c is None:
            if runs and runs[-1]["way"] is None:
                runs[-1]["ks"].append(k)
            else:
                runs.append(dict(way=None, ks=[k]))
            continue
        seg, foot, sense = c
        w = int(net.way[seg])
        if not runs or runs[-1]["way"] != w or runs[-1]["sense"] != sense:
            runs.append(dict(way=w, sense=sense, seg=[], foot=[], along=[], first=0, cut=0, head=[]))
        run = runs[-1]
        value = net.along(seg, foot)
        if run["along"]:
            value = net.near(w, value, run["along"][-1])
            if sense * (value - run["along"][-1]) < 0:
                continue
        run["seg"].append(seg); run["foot"].append(foot); run["along"].append(value)
    return runs


def join(net, a, b, reach=6):
    """Връзката от пътя на a към пътя на b. Ако двата пътя имат общ възел (кръстовище), линията
    минава през него, а проекциите след възела по a и преди него по b се махат (до reach от всяка
    страна). Иначе се търси кратък път по мрежата. Връща точките между двата пътя или None."""
    wa, wb, sa, sb = a["way"], b["way"], a["sense"], b["sense"]
    if wa == wb:
        return None
    last = a["along"][-1]
    shared = set(net.nodes[wa]) & set(net.nodes[wb])
    best = None
    for node in shared:
        ja = net.node_along(wa, node, last)
        jb = net.node_along(wb, node, b["along"][0])
        cut = sum(1 for v in a["along"][a["first"]:] if sa * (v - ja) > 0.5)
        first = sum(1 for v in b["along"] if sb * (v - jb) < -0.5)
        if cut > reach or first > reach or cut >= len(a["along"]) - a["first"] or first >= len(b["along"]):
            continue
        detour = abs(ja - last) + abs(b["along"][0] - jb)
        if best is None or detour < best[0]:
            best = (detour, node, ja, jb, cut, first)
    if best is not None:
        _, node, ja, jb, cut, first = best
        a["cut"], b["first"] = cut, first
        kept_a = a["along"][len(a["along"]) - cut - 1]
        return ([*net.vertices(wa, kept_a, ja), net.at[node]] + list(net.vertices(wb, jb, b["along"][first])))
    # Без общ възел: най-краткият път от края на отсечката на a до началото на отсечката на b.
    seg_a, seg_b = a["seg"][-1], b["seg"][0]
    exit_node = net.nb[seg_a] if sa > 0 else net.na[seg_a]
    entry_node = net.na[seg_b] if sb > 0 else net.nb[seg_b]
    gap = math.hypot(*(b["foot"][0] - a["foot"][-1]))
    nodes = net.route(int(exit_node), int(entry_node), 3 * gap + 30.0)
    if nodes is None:
        return None
    return [net.at[n] for n in nodes]


def unjump(path, jumps, reach=3):
    """Скок от точка k към k + 1 (k от jumps: между несвързани улици или към точка без ос наблизо)
    става плавен преход в рамките на около 35 м, както при смяна на лентата."""
    path = path.copy()
    for k in jumps:
        if k + 1 < len(path) and math.hypot(*(path[k + 1] - path[k])) > 1.6 * STEP:
            a, b = max(0, k - reach), min(len(path) - 1, k + 1 + reach)
            t = np.linspace(0, 1, b - a + 1)[1:-1, None]
            path[a + 1:b] = path[a] + (path[b] - path[a]) * t
    return path


def unspike(path, shift):
    """Маха точки, в които линията се връща назад (чупка над 120°): остатъци от кръстовищата."""
    for _ in range(5):
        if len(path) < 3:
            break
        u, w = path[1:-1] - path[:-2], path[2:] - path[1:-1]
        cos = np.einsum("ij,ij->i", u, w) / np.maximum(np.hypot(*u.T) * np.hypot(*w.T), 1e-9)
        bad = np.flatnonzero(cos < -0.5) + 1
        if not bad.size:
            break
        keep = np.ones(len(path), bool)
        keep[bad[::2]] = False
        path, shift = path[keep], shift[keep]
    return path, shift


def snap(raw, net, rule):
    """Трасето по осите на мрежата и отместването надясно (м) на всяка точка."""
    samples, heading = densify(raw, STEP)
    found = candidates(net, samples, heading, rule)
    choice = detours(net, found, viterbi(net, found))
    runs = runs_of(net, choice)
    links = [None] * len(runs)
    for r in range(1, len(runs)):
        if runs[r - 1]["way"] is not None and runs[r]["way"] is not None:
            links[r] = join(net, runs[r - 1], runs[r])
    path, shift, jumps = [], [], []
    for r, run in enumerate(runs):
        if run["way"] is None:
            if path:
                jumps.append(len(path) - 1)
            path += [samples[k] for k in run["ks"]]
            shift += [0.0] * len(run["ks"])
            continue
        side = rule["right"] if net.oneway[run["way"]] == 0 else 0.0
        if links[r]:
            path += links[r]
            shift += [side] * len(links[r])
        elif path:
            jumps.append(len(path) - 1)
        feet = run["foot"][run["first"]:len(run["foot"]) - run["cut"]]
        along = run["along"][run["first"]:len(run["along"]) - run["cut"]]
        for i, foot in enumerate(feet):
            if i:
                corners = net.vertices(run["way"], along[i - 1], along[i])
                path += list(corners)
                shift += [side] * len(corners)
            path.append(foot)
            shift.append(side)
    path, shift = unjump(np.array(path), jumps), np.array(shift)
    keep = [0] + [k for k in range(1, len(path)) if np.hypot(*(path[k] - path[k - 1])) > 0.05]
    path, shift = unspike(path[keep], shift[keep])
    # Отместването се сменя плавно, в рамките на 30 м, а не на скок при смяна на улицата.
    if rule["right"]:
        cum = np.concatenate(([0.0], np.cumsum(np.hypot(*np.diff(path, axis=0).T))))
        grid = np.arange(0, cum[-1] + 1, 1.0)
        level = np.interp(grid, cum, shift)
        kernel = np.ones(31) / 31
        smooth = np.convolve(np.pad(level, 15, mode="edge"), kernel, mode="valid")
        shift = np.interp(cum, grid, smooth)
    matched = sum(c is not None for c in choice)
    return path, shift, matched / max(1, len(choice))


def shape_path(raw, mode, nets):
    raw = dedupe(raw)
    if len(raw) < 2:
        return None, None
    if mode not in SNAP:
        keep = simplify(raw, 0.5)
        return raw[keep], None
    rule = SNAP[mode]
    raw = unreverse(raw)
    path, shift, matched = snap(raw, nets[rule["net"]], rule)
    changes = [k for k in range(1, len(shift)) if abs(shift[k] - shift[k - 1]) > 1e-3]
    keep = simplify(path, 0.2, fixed=changes + [k - 1 for k in changes])
    path, shift = path[keep], shift[keep]
    path, shift = fillet(path, shift, rule["turn"])
    path = offset(path, shift)
    path = dedupe(path)
    path = path[simplify(path, 0.4)]
    # При свързване на релсите на стрелка може отново да се появи късо връщане.
    if mode == "tram":
        path = unreverse(path, 25)
    return path, matched


def build(archive_path, destination, osm_path=None, refresh_osm=False):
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

    coords = {s: [(lon, lat) for _, lon, lat in sorted(p)] for s, p in shape_points.items() if len(p) > 1}
    everything = np.array([c for line in coords.values() for c in line])
    bbox = (everything[:, 1].min() - 0.005, everything[:, 0].min() - 0.005,
            everything[:, 1].max() + 0.005, everything[:, 0].max() + 0.005)
    osm_path = osm_path or osm_cache(bbox)
    if refresh_osm or not osm_path.exists():
        fetch_osm(bbox, osm_path)
    try:
        check_osm(osm_path.read_bytes(), bbox)
    except ValueError as error:
        raise ValueError(f"{osm_path}: {error}. Пусни с --refresh-osm за нов отговор.") from error
    nets = networks(osm_path)

    files = {mode: {"shapes": {}, "routes": defaultdict(list), "approximate": defaultdict(list)} for mode in MODES.values()}
    report = []
    for shape_id, line in sorted(coords.items()):
        route_ids = sorted(by_shape[shape_id])
        mode = routes[route_ids[0]]["mode"]
        raw = to_xy(line)
        path, matched = shape_path(raw, mode, nets)
        if path is None:
            continue
        files[mode]["shapes"][shape_id] = encode(to_lonlat(path))
        for route in route_ids:
            files[mode]["routes"][route].append(shape_id)
        if matched is not None:
            p95, worst = deviation(path, dedupe(raw))
            report.append((mode, shape_id, matched, p95, worst, length(path) / max(1e-6, length(raw))))
    for trip, stop_list in missing_shape.items():
        line = [at for _, at in sorted(stop_list)]
        if len(line) > 1:
            xy = dedupe(to_xy(line))
            if len(xy) > 1:
                route = trips[trip][0]
                encoded = encode(to_lonlat(xy))
                bucket = files[routes[route]["mode"]]["approximate"][route]
                if encoded not in bucket:
                    bucket.append(encoded)

    for route_id, route in routes.items():
        route["destinations"] = sorted(heads[route_id])
    for stop_id, lines in used_stops.items():
        stops[stop_id]["lines"] = sorted(lines)

    output = {}
    for mode, data in files.items():
        output[destination / f"{mode}.json"] = dumps({
            "shapes": data["shapes"],
            "routes": {r: sorted(s) for r, s in sorted(data["routes"].items())},
            "approximate": {r: s for r, s in sorted(data["approximate"].items())},
        }, "\n")
    counts = {mode: sum(routes[id]["mode"] == mode for id in running) for mode in MODES.values()}
    network = {
        "source": PORTAL, "feed": FEED, "agency": info.get("feed_publisher_name", "Център за градска мобилност"),
        "license": "CC BY-SA 4.0", "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/",
        "from": info.get("feed_start_date", ""), "until": info.get("feed_end_date", ""),
        "sha256": hashlib.sha256(archive_path.read_bytes()).hexdigest(),
        "routes": routes, "stops": [stops[stop_id] for stop_id in sorted(used_stops)],
    }
    if not running or not used_stops or not coords:
        raise ValueError("Архивът на ЦГМ няма курсове, спирки или трасета; нищо не е записано")
    output[destination / "network.json"] = dumps(network, "\n")
    write_all(output)
    print(f"{len(running)} routes with trips, {len(used_stops)} stops, {len(coords)} GTFS shapes")
    print(f"Modes: {counts}. Catalog entries without trips: {len(routes) - len(running)}.")
    missing = running - {r for data in files.values() for r in [*data["routes"], *data["approximate"]]}
    if missing:
        print(f"Routes with trips and no usable path: {sorted(missing)}")
    for mode in SNAP:
        part = [r for r in report if r[0] == mode]
        if not part:
            continue
        m = np.array([r[2] for r in part]); p = np.array([r[3] for r in part]); ratio = np.array([r[5] for r in part])
        print(f"{mode}: {len(part)} трасета; по ос в OSM {100 * m.mean():.1f}% от точките; "
              f"отклонение от GTFS (95%): медиана {np.median(p):.1f} м, най-голямо {p.max():.1f} м; "
              f"дължина спрямо GTFS {ratio.min():.3f}–{ratio.max():.3f}")
        for r in sorted(part, key=lambda r: -r[4])[:5]:
            print(f"   {r[1]}: по ос {100 * r[2]:.0f}%, 95% {r[3]:.1f} м, най-много {r[4]:.1f} м, дължина ×{r[5]:.3f}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("archive", type=Path)
    parser.add_argument("--out", type=Path, default=OUT)
    parser.add_argument("--osm", type=Path, help="готов файл с пътищата и релсите от Overpass (JSON)")
    parser.add_argument("--refresh-osm", action="store_true", help="тегли улиците и релсите отново")
    args = parser.parse_args()
    build(args.archive, args.out, args.osm, args.refresh_osm)
