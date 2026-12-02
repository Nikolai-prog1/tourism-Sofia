"""Локален сървър за web/ без кеширане, за да се вижда винаги последната версия.

    python scripts/serve.py [порт]      # по подразбиране 8765
"""
import functools
import http.server
import sys
from pathlib import Path

WEB = Path(__file__).resolve().parents[1] / "web"


class NoCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
    handler = functools.partial(NoCache, directory=str(WEB))
    print(f"http://localhost:{port}/")
    http.server.ThreadingHTTPServer(("", port), handler).serve_forever()
