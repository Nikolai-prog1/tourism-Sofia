"""Локален сървър за web/ без кеширане, за да се вижда винаги последната версия.

    python scripts/serve.py [порт]      # по подразбиране 8765, само от този компютър
    python scripts/serve.py --lan       # и от други устройства в мрежата, например телефон
"""
import argparse
import functools
import http.server
from pathlib import Path

WEB = Path(__file__).resolve().parents[1] / "web"


class NoCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


def server(port=8765, lan=False):
    handler = functools.partial(NoCache, directory=str(WEB))
    return http.server.ThreadingHTTPServer(("0.0.0.0" if lan else "127.0.0.1", port), handler)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("port", type=int, nargs="?", default=8765)
    parser.add_argument("--lan", action="store_true", help="приема връзки и от мрежата")
    args = parser.parse_args()
    httpd = server(args.port, args.lan)
    print(f"http://127.0.0.1:{args.port}/" + (" и на адреса на компютъра в мрежата" if args.lan else ""), flush=True)
    httpd.serve_forever()
