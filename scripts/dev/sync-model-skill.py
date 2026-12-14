"""Проверява или обновява копието на проектния скил за Codex."""

import argparse
from pathlib import Path


CANONICAL = (
    Path(__file__).resolve().parents[2] / ".claude/skills/my-threejs-model"
)
CODEX_NAME = "my_three.js_model"


def files(skill):
    return {
        path.relative_to(skill): path.read_bytes()
        for path in skill.rglob("*")
        if path.is_file() and "__pycache__" not in path.relative_to(skill).parts
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--codex", type=Path, default=Path.home() / ".codex" / "skills" / CODEX_NAME,
        help="път до папката на скила за Codex",
    )
    parser.add_argument("--write", action="store_true", help="обновява разликите")
    args = parser.parse_args()
    target = args.codex.resolve()
    if target.name != CODEX_NAME:
        parser.error(f"Името на целевата папка трябва да е {CODEX_NAME}")

    expected = files(CANONICAL)
    entry = Path("SKILL.md")
    claude_name = b"name: my-threejs-model"
    if expected[entry].splitlines()[1] != claude_name:
        parser.error("Неочаквано име в проектния SKILL.md")
    expected[entry] = expected[entry].replace(claude_name, b"name: " + CODEX_NAME.encode(), 1)

    existing = files(target)
    extra = existing.keys() - expected.keys()
    if extra:
        for path in sorted(extra):
            print(f"Допълнителен файл в Codex: {path}")
        return 1

    changed = [path for path, content in expected.items() if existing.get(path) != content]
    if changed and not args.write:
        for path in sorted(changed):
            print(f"За синхронизиране: {path}")
        return 1

    for path in sorted(changed, key=lambda path: (path == entry, path)):
        destination = target / path
        destination.parent.mkdir(parents=True, exist_ok=True)
        temporary = destination.with_name(destination.name + ".sync-tmp")
        temporary.write_bytes(expected[path])
        temporary.replace(destination)

    print(f"Съвпадат {len(expected)} файла. Имената за извикване са запазени.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
