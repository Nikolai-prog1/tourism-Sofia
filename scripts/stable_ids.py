"""Пази номерата на обектите: снимките, местата и моделите сочат към тях.

Номерът идва от реда във входния файл, затова вмъкнат запис мести всички след него. Преди запис
новият слой се сравнява с предишния: номер, под който вече стои друг обект на друго място, е грешка.
"""
import math

MOVED = 100  # м; под това разстояние промяната е поправка на място или на име


def _points(coordinates):
    if isinstance(coordinates[0], (int, float)):
        return [coordinates]
    return [p for part in coordinates for p in _points(part)]


def _center(feature):
    points = _points(feature["geometry"]["coordinates"])
    return sum(p[0] for p in points) / len(points), sum(p[1] for p in points) / len(points)


def reused_ids(layer, before, after):
    """Списък с грешки за номерата, които вече сочат към друг обект."""
    old = {f["id"]: f for f in before}
    errors = []
    for f in after:
        was = old.get(f["id"])
        if was is None:
            continue
        a, b = was["properties"].get("name"), f["properties"].get("name")
        if a and a == b:
            continue
        (x1, y1), (x2, y2) = _center(was), _center(f)
        distance = math.hypot((x2 - x1) * 81800, (y2 - y1) * 111000)
        if distance > MOVED:
            errors.append(f"{layer}:{f['id']} вече е друг обект: „{a}“ → „{b}“, на {distance:.0f} м")
    return errors
