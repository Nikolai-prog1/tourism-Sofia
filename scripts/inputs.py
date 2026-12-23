"""Описва и проверява външните входове, от които се правят данните на сайта.

    python scripts/inputs.py check  --cadastre <папка> --gtfs <zip> --mountains <папка>
    python scripts/inputs.py record --cadastre <папка>            # след нова доставка

Описът е в scripts/inputs.json: произход, лиценз, дата, размер и SHA-256 на всеки файл. В него няма
пътища от компютъра. Проверяват се само посочените източници: липсващ, нов или променен файл е грешка.
Пусни check преди генериране, а record заедно с новите данни.
"""
import argparse
import hashlib
import json
import sys
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from pathlib import Path

from safe_write import write_all

INDEX = Path(__file__).with_name("inputs.json")
# източник → кои файлове от папката се четат от скриптовете
PATTERNS = {
    "cadastre": ["сгради.zip"],
    "gtfs": ["*.zip"],
    "mountains": ["peaks.geojson", "huts-and-shelters.geojson"],
    "layers": ["*.geojson"],
    "osm": ["*.json"],
    "scan": ["*.zip"],
}


def describe(path):
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        while block := stream.read(1 << 20):
            digest.update(block)
    return {"bytes": path.stat().st_size, "sha256": digest.hexdigest()}


def files_of(source, path):
    """Описът на файловете: път спрямо папката (или само име, ако е посочен файл) → размер и хеш."""
    if path.is_file():
        found = {path.name: path}
    else:
        found = {p.relative_to(path).as_posix(): p for pattern in PATTERNS[source] for p in path.rglob(pattern)
                 if "__MACOSX" not in p.parts}
    with ThreadPoolExecutor(4) as pool:
        return dict(zip(sorted(found), pool.map(describe, (found[name] for name in sorted(found)))))


def compare(source, expected, actual):
    if len(expected) == len(actual) == 1:  # един файл може да е с друго име
        expected, actual = {"файлът": next(iter(expected.values()))}, {"файлът": next(iter(actual.values()))}
    errors = [f"{source}: липсва {name}" for name in expected.keys() - actual.keys()]
    errors += [f"{source}: няма го в описа {name}" for name in actual.keys() - expected.keys()]
    errors += [f"{source}: променен {name}" for name in expected.keys() & actual.keys() if expected[name] != actual[name]]
    return sorted(errors)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("action", choices=("check", "record"))
    for source in PATTERNS:
        parser.add_argument(f"--{source}", type=Path)
    args = parser.parse_args()
    index = json.loads(INDEX.read_text(encoding="utf-8"))
    given = {source: getattr(args, source) for source in PATTERNS if getattr(args, source)}
    if not given:
        parser.error("посочи поне един източник")
    errors = []
    for source, path in given.items():
        actual = files_of(source, path)
        if not actual:
            errors.append(f"{source}: няма файлове")
        elif args.action == "check":
            errors += compare(source, index["sources"][source]["files"], actual)
        else:
            index["sources"][source] |= {"recorded": date.today().isoformat(), "files": actual}
        print(f"{source}: {len(actual)} файла, {sum(f['bytes'] for f in actual.values()) / 1e6:.1f} MB")
    if errors:
        sys.exit("\n".join("ГРЕШКА: " + e for e in errors))
    if args.action == "record":
        write_all({INDEX: (json.dumps(index, ensure_ascii=False, indent=1) + "\n").encode("utf-8")})


if __name__ == "__main__":
    main()
