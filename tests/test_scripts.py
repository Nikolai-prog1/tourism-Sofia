"""Тестове на скриптовете за данни с малки входове, без външните архиви и без мрежа.

    python -m unittest tests/test_scripts.py       # нужни: scripts/requirements.txt
"""
import io
import json
import sys
import tempfile
import unittest
import urllib.error
from contextlib import redirect_stderr, redirect_stdout
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import numpy as np  # noqa: E402

import build_layers  # noqa: E402
import build_terrain  # noqa: E402
import build_transport  # noqa: E402
import inputs  # noqa: E402
import safe_write  # noqa: E402
import serve  # noqa: E402
from stable_ids import reused_ids  # noqa: E402


def feature(fid, name, lon=23.32, lat=42.69):
    return {"type": "Feature", "id": fid, "properties": {"name": name} if name else {},
            "geometry": {"type": "Point", "coordinates": [lon, lat]}}


class Folder(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.dir = Path(folder.name)

    def names(self):
        return sorted(p.name for p in self.dir.iterdir())


class SafeWrite(Folder):
    def test_interrupted_replace_restores_every_file(self):
        a, b, new = self.dir / "a", self.dir / "b", self.dir / "0"
        a.write_bytes(b"old a")
        b.write_bytes(b"old b")
        real, calls = safe_write.os.replace, []

        def replace(src, dst):
            calls.append(dst)
            if len(calls) == 3:
                raise PermissionError("заключен файл")
            real(src, dst)

        with mock.patch.object(safe_write.os, "replace", replace), self.assertRaises(PermissionError):
            safe_write.write_all({new: b"new", a: b"new a", b: b"new b"})
        self.assertEqual((a.read_bytes(), b.read_bytes()), (b"old a", b"old b"))
        self.assertEqual(self.names(), ["a", "b"])


class Layers(Folder):
    def run_main(self, features, *extra):
        out = self.dir / "out"
        out.mkdir(exist_ok=True)
        (self.dir / "Layers").mkdir(exist_ok=True)
        (self.dir / "Layers/galerii.geojson").write_text(json.dumps({"features": features}), encoding="utf-8")
        catalog = self.dir / "layers.json"
        catalog.write_text(json.dumps({"fields": {}, "groups": [{"id": "g", "layers": [
            {"id": "galerii", "file": "galerii.geojson", "geometry": "point"}]}]}), encoding="utf-8")
        with (mock.patch.multiple(build_layers, OUT=out, CATALOG=catalog), redirect_stdout(io.StringIO()),
              redirect_stderr(io.StringIO()),
              mock.patch.object(sys, "argv", ["build_layers.py", "--data", str(self.dir), *extra])):
            build_layers.main()
        return out / "galerii.geojson"

    def test_empty_source_and_shifted_ids_keep_the_previous_layer(self):
        museums = [feature(None, "Първи", 23.30), feature(None, "Втори", 23.35)]
        path = self.run_main(museums)
        before = path.read_bytes()
        self.assertEqual(len(json.loads(before)["features"]), 2)
        for broken in ([], [feature(None, "Нов", 23.40), *museums]):
            with self.assertRaises(SystemExit):
                self.run_main(broken)
            self.assertEqual(path.read_bytes(), before)
        self.run_main([feature(None, "Нов", 23.40), *museums], "--accept-ids")
        self.assertEqual(len(json.loads(path.read_bytes())["features"]), 3)

    def test_renamed_or_slightly_moved_place_is_the_same(self):
        old = [feature(1, "Стара", 23.30)]
        self.assertEqual(reused_ids("x", old, [feature(1, "Нова", 23.30)]), [])
        self.assertEqual(reused_ids("x", old, [feature(1, "Стара", 23.35)]), [])
        self.assertEqual(len(reused_ids("x", old, [feature(1, "Нова", 23.35)])), 1)


class Terrain(unittest.TestCase):
    def test_roof_is_removed_up_to_the_edge_and_only_in_the_city(self):
        x, y = (int(v * 2 ** 12) for v in build_terrain.mercator(23.35, 42.6965))
        around = [[np.full((8, 8), (640 + 32768) * 256) for _ in range(3)] for _ in range(3)]
        around[1][1][3, 7] = (1280 + 32768) * 256
        metres = build_terrain.smooth(around, 12, x, y) / 256 - 32768
        self.assertTrue(567 < metres[1, 1] < 568)  # подножията слизат към котата на центъра
        self.assertTrue(0 <= metres[3, 7] - metres[1, 1] <= 2)
        self.assertTrue((build_terrain.smooth(around, 12, x - 20, y) == around[1][1]).all())


class Overpass(Folder):
    BBOX = (42.60, 23.20, 42.80, 23.45)

    def answer(self, bbox=BBOX, **extra):
        s, w, n, e = bbox
        line = [{"lat": s, "lon": w}, {"lat": n, "lon": e}]
        return json.dumps({"elements": [{"type": "way", "nodes": [1, 2], "tags": tags, "geometry": line}
                                        for tags in ({"railway": "tram"}, {"highway": "primary"})], **extra}).encode()

    def test_only_a_complete_answer_is_accepted(self):
        build_transport.check_osm(self.answer(), self.BBOX)
        for broken in (b"<html>busy</html>", b'{"elements":[]}', self.answer(remark="runtime error: timed out"),
                       self.answer((42.60, 23.20, 42.70, 23.45))):
            with self.assertRaises(ValueError):
                build_transport.check_osm(broken, self.BBOX)

    def test_failed_download_keeps_the_cache_and_retries_wait(self):
        path = self.dir / "osm.json"
        path.write_bytes(b"old")
        busy = urllib.error.HTTPError("u", 429, "busy", {"Retry-After": "7"}, None)
        self.addCleanup(busy.close)
        html = lambda: io.BytesIO(b"<html>")  # noqa: E731
        with (mock.patch.object(build_transport.time, "sleep") as sleep, redirect_stdout(io.StringIO()),
              mock.patch.object(build_transport.urllib.request, "urlopen", side_effect=[busy, html(), html()]),
              self.assertRaises(ValueError)):
            build_transport.fetch_osm(self.BBOX, path)
        self.assertEqual(path.read_bytes(), b"old")
        self.assertEqual(sleep.call_args_list[0].args, (7,))
        with (mock.patch.object(build_transport.urllib.request, "urlopen", return_value=io.BytesIO(self.answer())),
              redirect_stdout(io.StringIO())):
            build_transport.fetch_osm(self.BBOX, path)
        self.assertEqual(path.read_bytes(), self.answer())

    def test_cache_depends_on_the_area(self):
        self.assertNotEqual(build_transport.osm_cache(self.BBOX), build_transport.osm_cache((42.5, 23.2, 42.8, 23.45)))


class Inputs(Folder):
    def test_missing_new_and_changed_archives(self):
        for name in "абв":
            (self.dir / name).mkdir()
            (self.dir / name / "сгради.zip").write_bytes(name.encode())
        recorded = inputs.files_of("cadastre", self.dir)
        self.assertEqual(len(recorded), 3)
        self.assertEqual(inputs.compare("cadastre", recorded, inputs.files_of("cadastre", self.dir)), [])
        (self.dir / "а/сгради.zip").unlink()
        (self.dir / "б/сгради.zip").write_bytes(b"x")
        self.assertEqual(inputs.compare("cadastre", recorded, inputs.files_of("cadastre", self.dir)),
                         ["cadastre: липсва а/сгради.zip", "cadastre: променен б/сгради.zip"])


class Serve(unittest.TestCase):
    def test_only_this_computer_by_default(self):
        for lan, host in ((False, "127.0.0.1"), (True, "0.0.0.0")):
            with serve.server(0, lan) as httpd:
                self.assertEqual(httpd.server_address[0], host)


if __name__ == "__main__":
    unittest.main()
