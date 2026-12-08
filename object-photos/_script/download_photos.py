import json, os, re, sys, time, math, csv, urllib.parse, urllib.request

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # папката object-photos
ROWS = [l.rstrip("\n").split("\t") for l in open(os.path.join(BASE, "_script", "objects.txt"), encoding="utf-8") if l.strip()][1:]
MAX_PER_OBJ = 5
WIDTH = 1280
UA = {"User-Agent": "IPA-GIS-photo-collector/1.0 (https://ip-arch.com; Sofia POI photo research) python-urllib"}
COMMONS = "https://commons.wikimedia.org/w/api.php"
WD = "https://www.wikidata.org/w/api.php"
IMG_EXT = (".jpg", ".jpeg", ".png", ".webp", ".tif", ".tiff")


import threading, urllib.error
_lock = threading.Lock()
_last = [0.0]
MIN_GAP = 0.4  # seconds between ANY two requests (all threads) ~ 3 req/s


def fetch(url, timeout, tries=8):
    for i in range(tries):
        with _lock:
            wait = _last[0] + MIN_GAP - time.time()
            if wait > 0:
                time.sleep(wait)
            _last[0] = time.time()
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code == 429 or e.code >= 500:
                ra = e.headers.get("Retry-After")
                pause = min(int(ra) if ra and ra.isdigit() else 5 * (i + 1), 30)
                print(f"  {e.code} {urllib.parse.urlparse(url).netloc} -> pause {pause}s", flush=True)
                with _lock:  # push the shared next-slot time forward for all threads
                    _last[0] = max(_last[0], time.time() + pause)
                continue
            return None
        except Exception:
            time.sleep(3 * (i + 1))
    return None


def get(url, params, tries=8):
    q = url + "?" + urllib.parse.urlencode({**params, "format": "json"})
    data = fetch(q, 40, tries)
    try:
        return json.loads(data) if data else {}
    except Exception:
        return {}


def dist(a, b, c, d):
    R = 6371000
    p1, p2 = math.radians(a), math.radians(c)
    dp, dl = p2 - p1, math.radians(d - b)
    h = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * R * math.asin(math.sqrt(h))


def safe(name):
    name = re.sub(r'[„“”"«»]', "", name)
    name = re.sub(r'[<>:/\\|?*]', "-", name)
    return re.sub(r"\s+", " ", name).strip(" .")[:120]


def clean_query(name):
    n = re.sub(r'[„“”"«»]', "", name)
    n = re.sub(r"^Сградата на (хотел и |хотел-ресторант )?", "", n)
    return n.strip()


def wikidata_files(name, lat, lon):
    """Find Wikidata item near coords -> Commons category files + P18."""
    files = []
    qs = [clean_query(name)]
    q2 = re.sub(r"^(Къща[ -]+музей|Галерия[ -]+музей|Галерия|Музей на|Сградата на)\s*", "", qs[0]).strip()
    if q2 and q2 != qs[0]:
        qs.append(q2)
    id_lists = []
    for q in qs:
        res = get(WD, {"action": "wbsearchentities", "search": q, "language": "bg", "uselang": "bg", "limit": 7})
        id_lists.append([s["id"] for s in res.get("search", [])])
    # fallback: bg Wikipedia full-text search -> linked Wikidata items
    for wiki in ("bg", "en"):
        r = get(f"https://{wiki}.wikipedia.org/w/api.php", {"action": "query", "generator": "search",
                "gsrsearch": qs[0] if wiki == "bg" else qs[0] + " Sofia", "gsrlimit": 5, "prop": "pageprops", "ppprop": "wikibase_item"})
        pages = sorted(r.get("query", {}).get("pages", {}).values(), key=lambda p: p.get("index", 99))
        id_lists.append([p["pageprops"]["wikibase_item"] for p in pages if "wikibase_item" in p.get("pageprops", {})])
    for ids in id_lists:
        if not ids:
            continue
        ents = get(WD, {"action": "wbgetentities", "ids": "|".join(ids), "props": "claims"}).get("entities", {})
        for i in ids:
            cl = ents.get(i, {}).get("claims", {})
            try:
                c = cl["P625"][0]["mainsnak"]["datavalue"]["value"]
            except Exception:
                continue
            if dist(lat, lon, c["latitude"], c["longitude"]) > (3000 if lat < 42.64 or lat > 42.75 else 800):
                continue
            for s in cl.get("P18", []):
                try:
                    files.append("File:" + s["mainsnak"]["datavalue"]["value"])
                except Exception:
                    pass
            for s in cl.get("P373", []):
                try:
                    files += category_files(s["mainsnak"]["datavalue"]["value"], depth=1)
                except Exception:
                    pass
            if files:
                return files, i
    return files, None


def category_files(cat, depth=1):
    out, cont, subcats = [], {}, []
    while True:
        r = get(COMMONS, {"action": "query", "list": "categorymembers", "cmtitle": "Category:" + cat,
                          "cmtype": "file|subcat", "cmlimit": 500, **cont})
        for m in r.get("query", {}).get("categorymembers", []):
            if m["ns"] == 6:
                out.append(m["title"])
            elif m["ns"] == 14:
                subcats.append(m["title"][9:])
        if "continue" in r and len(out) < 300:
            cont = r["continue"]
        else:
            break
    if depth > 0 and len(out) < MAX_PER_OBJ:
        for sc in subcats[:8]:
            out += category_files(sc, depth - 1)
            if len(out) > 150:
                break
    return out


def text_search(name):
    core = re.sub(r"^(Къща[ -]+музей|Галерия[ -]+музей|Сградата на|Паметникът на|Паметник на|Скулптура на)\s*", "", clean_query(name)).strip()
    r = get(COMMONS, {"action": "query", "list": "search", "srsearch": f'"{core}" filetype:bitmap',
                      "srnamespace": 6, "srlimit": 30})
    return [s["title"] for s in r.get("query", {}).get("search", [])]


def geo_search(lat, lon, radius):
    r = get(COMMONS, {"action": "query", "list": "geosearch", "gscoord": f"{lat}|{lon}",
                      "gsradius": radius, "gsnamespace": 6, "gslimit": 60})
    return [g["title"] for g in r.get("query", {}).get("geosearch", [])]


def image_info(titles):
    info = {}
    for k in range(0, len(titles), 40):
        chunk = titles[k:k + 40]
        r = get(COMMONS, {"action": "query", "titles": "|".join(chunk), "prop": "imageinfo",
                          "iiprop": "url|mime|size|extmetadata", "iiurlwidth": WIDTH})
        for p in r.get("query", {}).get("pages", {}).values():
            ii = (p.get("imageinfo") or [None])[0]
            if ii:
                info[p["title"]] = ii
    return info


def download(url, path):
    data = fetch(url, 90)
    if not data:
        return False
    with open(path, "wb") as f:
        f.write(data)
    return True


def strip_html(s):
    return re.sub(r"<[^>]+>", "", s or "").strip()


def process(idx0, row0):
    summary = []
    for idx, (layer, name, lat, lon) in [(idx0, row0)]:
        lat, lon = float(lat), float(lon)
        folder = os.path.join(BASE, safe(layer), safe(name))
        os.makedirs(folder, exist_ok=True)
        if os.path.exists(os.path.join(folder, "_sources.csv")):
            summary.append((layer, name, "skip"))
            continue
        monastery = layer.startswith("Манастири")
        wd_files, qid = wikidata_files(name, lat, lon)
        cands = wd_files + text_search(name) + geo_search(lat, lon, 400 if monastery else 60)
        seen, titles = set(), []
        for t in cands:
            if t not in seen and t.lower().endswith(IMG_EXT):
                seen.add(t); titles.append(t)
        info = image_info(titles[:40])
        rows, n = [], 0
        for t in titles:
            ii = info.get(t)
            if not ii or not ii.get("mime", "").startswith("image/"):
                continue
            if ii.get("width", 0) < 500 or ii.get("height", 0) < 350:
                continue
            n += 1
            ext = os.path.splitext(ii.get("thumburl") or ii["url"])[1].lower() or ".jpg"
            if ext not in IMG_EXT:
                ext = ".jpg"
            fn = f"{n:02d}_{safe(t[5:].rsplit('.', 1)[0])[:70]}{ext}"
            if download(ii.get("thumburl") or ii["url"], os.path.join(folder, fn)):
                em = ii.get("extmetadata", {})
                rows.append([fn, ii.get("descriptionurl", ""), strip_html(em.get("Artist", {}).get("value")),
                             em.get("LicenseShortName", {}).get("value", "")])
            else:
                n -= 1
            if n >= MAX_PER_OBJ:
                break
            time.sleep(0.3)
        if len(rows) < 3:
            # fallback: photos taken nearby (may show surroundings) -> separate subfolder
            near = os.path.join(folder, "_наблизо (непроверени)")
            ntitles = [t for t in geo_search(lat, lon, 600 if monastery else 120) if t not in seen and t.lower().endswith(IMG_EXT)]
            ninfo = image_info(ntitles[:40])
            k = 0
            for t in ntitles:
                ii = ninfo.get(t)
                if not ii or ii.get("width", 0) < 500:
                    continue
                os.makedirs(near, exist_ok=True)
                k += 1
                ext = os.path.splitext(ii.get("thumburl") or ii["url"])[1].lower()
                ext = ext if ext in IMG_EXT else ".jpg"
                fn = f"{k:02d}_{safe(t[5:].rsplit('.', 1)[0])[:70]}{ext}"
                if download(ii.get("thumburl") or ii["url"], os.path.join(near, fn)):
                    em = ii.get("extmetadata", {})
                    rows.append(["_наблизо/" + fn, ii.get("descriptionurl", ""), strip_html(em.get("Artist", {}).get("value")),
                                 em.get("LicenseShortName", {}).get("value", "")])
                else:
                    k -= 1
                if k >= MAX_PER_OBJ:
                    break
                time.sleep(0.3)
        with open(os.path.join(folder, "_sources.csv"), "w", newline="", encoding="utf-8-sig") as f:
            w = csv.writer(f)
            w.writerow(["file", "commons_page", "author", "license"])
            w.writerows(rows)
        print(f"[{idx+1}/{len(ROWS)}] {layer} | {name}: {len(rows)} (wikidata={qid})", flush=True)
        summary.append((layer, name, len(rows)))
    return summary


def safe_process(a):
    try:
        return process(*a)
    except Exception as e:
        print(f"ERROR {a[1][1]}: {e}", flush=True)
        return [(a[1][0], a[1][1], "error")]


def main():
    from concurrent.futures import ThreadPoolExecutor
    only = sys.argv[1:]  # optional row indices
    jobs = [(i, r) for i, r in enumerate(ROWS) if not only or str(i) in only]
    summary = []
    with ThreadPoolExecutor(max_workers=1) as ex:
        for s in ex.map(safe_process, jobs):
            summary += s
    with open(os.path.join(BASE, "_summary.csv"), "a", newline="", encoding="utf-8-sig") as f:
        csv.writer(f).writerows(summary)
    print("DONE", flush=True)


if __name__ == "__main__":
    main()
