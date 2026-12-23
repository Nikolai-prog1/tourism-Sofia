"""Записва свързани файлове накуп: или всички нови, или никой (предишният набор остава).

Скриптовете за данни първо подготвят и проверяват целия резултат, после викат write_all().
"""
import json
import os
import uuid
from pathlib import Path


def dumps(value, end=""):
    return (json.dumps(value, ensure_ascii=False, separators=(",", ":")) + end).encode("utf-8")


def write_all(files):
    """files: {път: байтове}. При грешка връща вече сменените файлове и чисти временните.

    Рязко спиране на процеса точно по време на смяната (няколко преименувания) не се покрива.
    """
    files = {Path(path): data for path, data in files.items()}
    temporary, replaced = {}, []
    try:
        for path, data in files.items():
            path.parent.mkdir(parents=True, exist_ok=True)
            temporary[path] = path.with_name(f".{path.name}.{uuid.uuid4().hex}.tmp")
            temporary[path].write_bytes(data)
        for path, temp in temporary.items():
            before = path.read_bytes() if path.exists() else None
            os.replace(temp, path)
            replaced.append((path, before))
    except BaseException:
        for path, before in reversed(replaced):
            if before is None:
                path.unlink(missing_ok=True)
            else:
                path.write_bytes(before)
        raise
    finally:
        for temp in temporary.values():
            temp.unlink(missing_ok=True)
