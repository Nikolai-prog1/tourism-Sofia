"""Подготвя началните обекти, търсачката и храмовете по вероизповедание."""
import json
from pathlib import Path

DATA = Path(__file__).resolve().parents[1] / "web/data"
FEATURED_TEMPLES = (2276, 1323)
THEATRE = "teatri:1"


def read(name):
    return json.loads((DATA / name).read_text(encoding="utf-8"))


def write(name, data):
    (DATA / name).write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")


def main():
    catalog = read("layers.json")
    temples = read("hramove.json")["features"]
    scans = read("scans.json")["scans"]
    city = read("city/manifest.json")
    lists = {}
    theatre = None
    fields = ("name", "address", "district", "kind", "n", "route_name", "ele", "approx")
    # Затворената хижа или спрян лифт се вижда и в списъка: червен знак и състоянието в подзаглавието.
    closed = ("closed", "status")
    for group in catalog["groups"]:
        for layer in group["layers"]:
            if layer.get("search") is False:
                continue
            features = read("layers/" + layer["file"])["features"]
            lists[layer["id"]] = [
                {"id": f["id"], "properties": {k: f["properties"][k] for k in fields + (closed if f["properties"].get("closed") else ())
                                               if k in f["properties"]}}
                for f in features
                if f["properties"].get("name") and not f["properties"].get("line") and not f["properties"].get("unnamed")
            ]
            if layer["id"] == "teatri":
                theatre = next(f for f in features if f["id"] == 1)

    faiths = {t["faith"]: 0 for t in temples}
    for faith in faiths:
        records = [t for t in temples if t["faith"] == faith]
        faiths[faith] = len(records)
        write(f"temples/{faith}.json", records)

    refs = {key: city["refs"][key] for key in [THEATRE, *(f"t:{i}" for i in FEATURED_TEMPLES)]}
    write("start.json", {
        "temples": [t for t in temples if t["id"] in FEATURED_TEMPLES],
        "theatre": theatre,
        "atlas": {"refs": refs, "footprints": {refs[THEATRE]: city["footprints"][str(refs[THEATRE])]}},
        "counts": {key: len(rows) for key, rows in lists.items()} | faiths | {"scans": len(scans)},
    })
    write("search.json", {
        "layers": lists,
        "temples": [{k: t[k] for k in ("id", "name", "address", "faith")} for t in temples],
        "scans": [{k: s[k] for k in ("id", "name", "address")} for s in scans],
    })


if __name__ == "__main__":
    (DATA / "temples").mkdir(exist_ok=True)
    main()
