"""Намира всеки храм в Wikidata и взема реална снимка (Wikimedia Commons) и атрибути.

За всеки обект от web/data/hramove.json:
  1. статиите от списъка TITLES в Уикипедия (bg/en), проверени по координати (до 350 м);
     при няколко печели тази с общи думи в името;
  2. взема: снимка (P18), година на построяване (P571), архитект (P84), стил (P149),
     статут на паметник (P1435), вероизповедание (P140), сайт (P856), страница в Уикипедия;
  3. за снимката взема умалена версия, автор и лиценз от Commons (за задължителния надпис).

Изход: web/data/hramove_wiki.json и снимките в web/data/photos/ (сайтът не зарежда нищо от Wikimedia). Заглавията за търсене са в TITLES и PREFIXES.
Пускане:  python scripts/fetch_wikidata.py
"""

from __future__ import annotations

import json
import math
import re
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "web" / "data"
UA = {"User-Agent": "sofia-tourism-map/1.0 (static site build script)"}
WD = "https://www.wikidata.org/w/api.php"
COMMONS = "https://commons.wikimedia.org/w/api.php"
MAX_M = 400



def get(url, params):
    q = url + "?" + urllib.parse.urlencode({**params, "format": "json"})
    for attempt in range(6):
        try:
            with urllib.request.urlopen(urllib.request.Request(q, headers=UA), timeout=30) as r:
                data = json.loads(r.read().decode("utf-8"))
            if "error" in data and "busy" in data["error"].get("code", ""):
                raise RuntimeError(data["error"]["code"])
            return data
        except Exception as e:  # 429 / претоварване: изчакай все по-дълго
            print(f"    повтарям след грешка: {e}")
            time.sleep(5 * (attempt + 1))
    raise RuntimeError(q)


def dist(lon1, lat1, lon2, lat2):
    k = math.cos(math.radians(lat1))
    return math.hypot((lon1 - lon2) * 111320 * k, (lat1 - lat2) * 110574)


# Възможни заглавия на статиите (bg и en). Пренасочванията се следват, а всяко попадение
# се проверява по координатите на статията, така че грешно заглавие просто не се приема.
TITLES = {
    2276: ["Храм-паметник „Свети Александър Невски“", "Свети Александър Невски (катедрала в София)", "en:Alexander Nevsky Cathedral, Sofia"],
    2678: ["Света Неделя (катедрала)", "Света Неделя (катедрала в София)", "en:St Nedelya Church"],
    2758: ["Руска църква (София)", "Свети Николай Чудотворец (църква в София)", "en:Russian Church, Sofia"],
    1323: ["Света София (църква в София)", "Света София (базилика)", "en:Hagia Sophia Church, Sofia"],
    2759: ["Ротонда „Свети Георги“ (София)", "Свети Георги (ротонда в София)", "en:Church of St George, Sofia"],
    2679: ["Баня баши джамия", "Баня Баши", "en:Banya Bashi Mosque"],
    1322: ["Софийска синагога", "en:Sofia Synagogue"],
    1315: ["Свети Йосиф (катедрала в София)", "Свети Йосиф (катедрала)", "en:St Joseph Cathedral, Sofia"],
    2321: ["Света Параскева (църква в София)", "en:Church of St. Paraskeva, Sofia"],
    2757: ["Свети Седмочисленици (църква в София)", "Свети Седмочисленици", "en:Church of the Seven Saints"],
    3128: ["Свети Николай Софийски (църква в София)", "en:Church of St Nicholas of Sofia"],
    2761: ["Свети Свети Кирил и Методий (църква в София)", "Свети Кирил и Методий (църква в София)"],
    1310: ["Света Троица (румънска църква в София)", "Румънска църква (София)"],
    1321: ["Свети Георги Победоносец (църква в София)"],
    2756: ["Свети Андрей (църква в София)", "Свети Андрей Първозвани (църква в София)"],
    1324: ["Преображение Господне (църква в София)"],
    1311: ["Боянска църква", "en:Boyana Church"],
    2760: ["Света Петка Самарджийска", "en:Church of St Petka of the Saddlers"],
}


# Префикси за list=allpages (не минава през търсачката): намират статии с непознато точно заглавие.
PREFIXES = {
    1315: ["Свети Йосиф", "en:St. Joseph Cathedral", "en:St Joseph Cathedral", "en:Cathedral of St. Joseph"],
    2321: ["Света Параскева", "en:Church of St. Paraskeva", "en:St. Paraskeva"],
    2757: ["Свети Седмочисленици", "en:Seven Saints Church", "en:Church of the Seven Saints"],
    3128: ["Свети Николай Софийски", "en:St. Nicholas of Sofia", "en:Church of St. Nicholas"],
    2761: ["Свети Свети Кирил и Методий", "Свети Кирил и Методий"],
    1310: ["Света Троица", "Румънска църква", "en:Romanian Church"],
    1321: ["Свети Георги Победоносец"],
    2756: ["Свети Андрей"],
    1324: ["Преображение Господне"],
    1311: ["Боянска"],
    2679: ["Баня баши", "Баня Баши"],
}


def wiki_pages(lang, titles):
    out = []
    api = f"https://{lang}.wikipedia.org/w/api.php"
    for i in range(0, len(titles), 40):
        r = get(api, {"action": "query", "titles": "|".join(titles[i:i + 40]), "prop": "pageprops|coordinates",
                      "ppprop": "wikibase_item", "redirects": 1})
        for pg in r.get("query", {}).get("pages", {}).values():
            q = pg.get("pageprops", {}).get("wikibase_item")
            co = (pg.get("coordinates") or [None])[0]
            if q and co:
                out.append({"qid": q, "label": pg["title"], "lon": co["lon"], "lat": co["lat"]})
        time.sleep(1.0)
    return out


# Вече потвърдени (по координати) съответствия: не се търсят отново.
KNOWN = {
    2679: "Q790052", 1311: "Q276553", 2760: "Q1766560", 2758: "Q873892", 1323: "Q602853", 1322: "Q942127",
    2276: "Q43282", 2678: "Q520753", 2759: "Q2598073", 2757: "Q2989415",
}


def candidates(temples):
    """За всеки храм: статиите от TITLES и PREFIXES с координати и Wikidata номер."""
    per = {}
    for tid in {**TITLES, **PREFIXES}:
        if tid in KNOWN:
            continue
        names = {"bg": set(), "en": set()}
        for x in TITLES.get(tid, []):
            names["en" if x.startswith("en:") else "bg"].add(x[3:] if x.startswith("en:") else x)
        for x in PREFIXES.get(tid, []):
            lang, pre = ("en", x[3:]) if x.startswith("en:") else ("bg", x)
            r = get(f"https://{lang}.wikipedia.org/w/api.php", {"action": "query", "list": "allpages", "apprefix": pre, "aplimit": 25})
            names[lang].update(pg["title"] for pg in r.get("query", {}).get("allpages", []))
            time.sleep(1.0)
        per[tid] = [c for lang in ("bg", "en") if names[lang] for c in wiki_pages(lang, sorted(names[lang]))]
    return per


def entities(ids, props="claims|labels|sitelinks|descriptions"):
    out = {}
    for i in range(0, len(ids), 40):
        r = get(WD, {"action": "wbgetentities", "ids": "|".join(ids[i:i + 40]), "props": props, "languages": "bg|en"})
        out.update(r.get("entities", {}))
        time.sleep(1.0)
    return out


def words(s):
    return set(w for w in re.findall(r"[а-яa-z]{4,}", s.lower()) if w not in {"църква", "храм", "свети", "света", "катедрален", "паметник", "църквата"})


def find(t, cands):
    """Най-близкият храм до 150 м; при няколко печели този с общи думи в името."""
    scored = []
    for c in cands:
        d = dist(t["lon"], t["lat"], c["lon"], c["lat"])
        if d > 350:
            continue
        common = len(words(t["name"]) & words(c["label"] or ""))
        scored.append((-common, d, c))
    scored.sort(key=lambda x: (x[0], x[1]))
    return scored[0][2] if scored and (scored[0][0] < 0 or scored[0][1] < 120) else None


def photo_info(filename):
    r = get(COMMONS, {
        "action": "query", "titles": "File:" + filename, "prop": "imageinfo",
        "iiprop": "url|extmetadata", "iiurlwidth": 960,
    })
    page = next(iter(r["query"]["pages"].values()))
    ii = page.get("imageinfo", [{}])[0]
    md = ii.get("extmetadata", {})
    strip = lambda s: re.sub(r"<[^>]+>", "", s or "").strip()
    return {
        "file": filename,
        "thumb": ii.get("thumburl"),
        "width": ii.get("thumbwidth"),
        "height": ii.get("thumbheight"),
        "page": ii.get("descriptionurl"),
        "author": strip(md.get("Artist", {}).get("value"))[:120],
        "license": strip(md.get("LicenseShortName", {}).get("value")),
        "licenseUrl": md.get("LicenseUrl", {}).get("value"),
    }


def photos_info(files):
    out = {}
    for i in range(0, len(files), 40):
        r = get(COMMONS, {"action": "query", "titles": "|".join("File:" + f for f in files[i:i + 40]), "prop": "imageinfo",
                          "iiprop": "url|extmetadata", "iiurlwidth": 960})
        norm = {n["to"]: n["from"] for n in r["query"].get("normalized", [])}
        for page in r["query"]["pages"].values():
            ii = page.get("imageinfo", [{}])[0]
            md = ii.get("extmetadata", {})
            strip = lambda s: re.sub(r"<[^>]+>", "", s or "").strip()
            name = norm.get(page["title"], page["title"])[5:]
            out[name] = {
                "file": name, "thumb": ii.get("thumburl"), "width": ii.get("thumbwidth"), "height": ii.get("thumbheight"),
                "page": ii.get("descriptionurl"), "author": clean_author(strip(md.get("Artist", {}).get("value")))[:120],
                "license": strip(md.get("LicenseShortName", {}).get("value")), "licenseUrl": md.get("LicenseUrl", {}).get("value"),
            }
    return out


def wiki_link(e):
    sl = e.get("sitelinks", {})
    for key, host in (("bgwiki", "bg"), ("enwiki", "en")):
        if key in sl:
            return f"https://{host}.wikipedia.org/wiki/" + urllib.parse.quote(sl[key]["title"].replace(" ", "_"))
    return None


# Wikidata понякога няма български етикет; тези се превеждат тук.
BG = {
    "Russian Revival architecture": "Руски възрожденски стил",
    "Moorish Revival architecture": "Неомавритански стил",
    "Early Christian architecture": "Раннохристиянска архитектура",
}


def clean_author(a):
    return "" if not a or "No machine-readable" in a else a


def vals(e, p):
    out = []
    for c in e.get("claims", {}).get(p, []):
        if c.get("rank") == "deprecated":
            continue
        v = c["mainsnak"].get("datavalue", {}).get("value")
        if v is not None:
            out.append(v)
    return out


def label(e):
    lb = e.get("labels", {})
    return (lb.get("bg") or lb.get("en") or {}).get("value")


def ids_of(e, p):
    return [v["id"] for v in vals(e, p) if isinstance(v, dict) and "id" in v]


def download_photos(out):
    """Снимките се пазят в сайта (web/data/photos), за да не зарежда браузърът нищо от Wikimedia."""
    folder = DATA / "photos"
    folder.mkdir(exist_ok=True)
    for tid, rec in out.items():
        ph = rec.get("photo")
        if not ph or not ph.get("thumb"):
            continue
        dest = folder / f"{tid}.jpg"
        if not dest.exists():
            req = urllib.request.Request(ph["thumb"], headers=UA)
            with urllib.request.urlopen(req, timeout=60) as r:
                dest.write_bytes(r.read())
            time.sleep(1.0)
        ph["src"] = f"data/photos/{tid}.jpg"


def main():
    import sys
    if "--photos-only" in sys.argv:  # само сваля снимките за готовия hramove_wiki.json
        out = json.loads((DATA / "hramove_wiki.json").read_text(encoding="utf-8"))
        download_photos(out)
        (DATA / "hramove_wiki.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
        print(f"{sum(1 for r in out.values() if (r.get('photo') or {}).get('src'))} снимки в web/data/photos")
        return
    temples = json.loads((DATA / "hramove.json").read_text(encoding="utf-8"))["features"]
    per = candidates(temples)
    found = {}
    for t in temples:
        c = {"qid": KNOWN[t["id"]], "label": "(потвърден)"} if t["id"] in KNOWN else find(t, per.get(t["id"], []))
        found[t["id"]] = c
        print(f"  {t['name'][:50]:50} → {c and c['qid']} {c and c['label']}")
    ents = entities(sorted({c["qid"] for c in found.values() if c}))
    time.sleep(1.0)
    refs_ids = sorted({i for c in found.values() if c for p in ("P84", "P149", "P1435") for i in ids_of(ents[c["qid"]], p)})
    refs = entities(refs_ids, "labels") if refs_ids else {}
    names = lambda e, p: [BG.get(label(refs[i]), label(refs[i])) for i in ids_of(e, p) if i in refs and label(refs[i])]
    files = sorted({vals(ents[c["qid"]], "P18")[0] for c in found.values() if c and vals(ents[c["qid"]], "P18")})
    info = photos_info(files) if files else {}
    out = {}
    for tid, c in found.items():
        if not c:
            continue
        e = ents[c["qid"]]
        years = sorted({int(v["time"][1:5]) for v in vals(e, "P571") if v.get("time", "")[1:5].isdigit()})
        img = (vals(e, "P18") or [None])[0]
        out[tid] = {
            "wikidata": c["qid"], "built": years[0] if years else None,
            "architects": names(e, "P84"), "styles": names(e, "P149"), "heritage": names(e, "P1435"),
            "website": next(iter(vals(e, "P856")), None), "wikipedia": wiki_link(e),
            "photo": info.get(img) if img else None,
        }
    download_photos(out)
    (DATA / "hramove_wiki.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"{len(out)}/{len(temples)} в Wikidata, {sum(1 for r in out.values() if r['photo'])} със снимка")


if __name__ == "__main__":
    main()
