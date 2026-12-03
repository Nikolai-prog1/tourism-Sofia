"""Локален сървър за web/ без кеширане, за да се вижда винаги последната версия.

    python scripts/serve.py [порт]      # по подразбиране 8765
"""
import functools
import http.server
import sys
from pathlib import Path

WEB = Path(__file__).resolve().parents[1] / "web"


# Хедърите за сигурност от Launch Bible, гл. 05 („Конфигурация на production“).
# CSP е и в index.html (за хостинг без хедъри); тук се добавя frame-ancestors, което работи само като хедър.
SECURITY_HEADERS = {
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
    "Content-Security-Policy": "frame-ancestors 'self'",
}


class NoCache(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map,
                      ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json",
                      ".geojson": "application/geo+json", ".svg": "image/svg+xml", ".woff2": "font/woff2",
                      ".glb": "model/gltf-binary", ".gltf": "model/gltf+json"}

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        for k, v in SECURITY_HEADERS.items():
            self.send_header(k, v)
        super().end_headers()


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
    handler = functools.partial(NoCache, directory=str(WEB))
    print(f"http://localhost:{port}/")
    http.server.ThreadingHTTPServer(("127.0.0.1", port), handler).serve_forever()
