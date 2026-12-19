#!/usr/bin/env python3
"""Local server for the US tool page (OpenAllChartUS.html).

Run it from anywhere:   python3 us_server.py
(or double-click "Start_US_tool.command" on a Mac). Then open
http://127.0.0.1:8001/OpenAllChartUS.html

What it does:
  * serves the files in this folder (the tool pages) to your own browser only:
    it listens on 127.0.0.1, so other computers cannot reach it;
  * at /barchart/latest it returns the newest Barchart "Nasdaq 52-week new highs"
    CSV from your Downloads folder, e.g. nasdaq-52-week-new-highs-12-19-2026.csv
    (also "... (1).csv" when you download twice on one day).

It only reads. It never changes, moves or deletes anything in Downloads, and it
reads no other file there: only names that match Barchart's pattern.

Options:  --port 8001   --downloads /path/to/folder   --no-browser
Stop it with Ctrl+C (or close the Terminal window).
"""

import argparse
import http.server
import json
import os
import re
import sys
import threading
import webbrowser
from datetime import datetime

HERE = os.path.dirname(os.path.abspath(__file__))
PAGE = "OpenAllChartUS.html"
# nasdaq-52-week-new-highs-12-19-2026.csv, optionally " (3)" before .csv
BARCHART_RE = re.compile(r"^nasdaq-52-week-new-highs-(\d{2})-(\d{2})-(\d{4})(?: \((\d+)\))?\.csv$", re.I)
MAX_CSV_BYTES = 5 * 1024 * 1024


def newest_barchart_csv(folder):
    """The newest matching file in folder (by the date in its name, then by time saved), or None."""
    best = None
    try:
        names = os.listdir(folder)
    except OSError:
        return None
    for name in names:
        m = BARCHART_RE.match(name)
        if not m:
            continue
        path = os.path.join(folder, name)
        if not os.path.isfile(path) or os.path.islink(path):
            continue
        mm, dd, yyyy = m.group(1), m.group(2), m.group(3)
        try:
            mtime = os.path.getmtime(path)
        except OSError:
            continue
        key = (f"{yyyy}{mm}{dd}", mtime)
        if best is None or key > best[0]:
            best = (key, name, path, mtime, f"{yyyy}-{mm}-{dd}")
    return best


class Handler(http.server.SimpleHTTPRequestHandler):
    downloads = None
    allowed_hosts = set()

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=HERE, **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def _host_ok(self):
        # Only answer requests addressed to this computer by name (blocks tricks
        # where another website points its own name at 127.0.0.1)
        return (self.headers.get("Host") or "").lower() in self.allowed_hosts

    def _json(self, code, obj):
        body = json.dumps(obj).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if not self._host_ok():
            self.send_error(403, "Use http://127.0.0.1 or http://localhost")
            return
        path = self.path.split("?", 1)[0]
        if path in ("/", ""):
            self.send_response(302)
            self.send_header("Location", "/" + PAGE)
            self.end_headers()
            return
        if path == "/barchart/latest":
            self.barchart_latest()
            return
        if path.endswith(".py") or "/." in path:
            self.send_error(404)
            return
        super().do_GET()

    def do_POST(self):
        self.send_error(405)

    do_PUT = do_DELETE = do_PATCH = do_POST

    def barchart_latest(self):
        found = newest_barchart_csv(self.downloads)
        if not found:
            self._json(200, {"ok": True, "found": False, "folder": self.downloads})
            return
        _, name, path, mtime, date = found
        try:
            if os.path.getsize(path) > MAX_CSV_BYTES:
                raise ValueError("file is unexpectedly large")
            with open(path, "r", encoding="utf-8-sig", errors="replace") as f:
                text = f.read()
        except (OSError, ValueError) as e:
            self._json(200, {"ok": False, "error": f"Could not read {name}: {e}"})
            return
        self._json(200, {"ok": True, "found": True, "name": name, "date": date,
                         "savedAt": datetime.fromtimestamp(mtime).isoformat(timespec="seconds"),
                         "mtime": mtime, "csv": text})

    def log_request(self, code="-", size="-"):
        # Keep the Terminal quiet: errors are still printed (by log_error)
        pass


def main():
    ap = argparse.ArgumentParser(description="Local server for the US tool page")
    ap.add_argument("--port", type=int, default=8001)
    ap.add_argument("--downloads", default=os.path.expanduser("~/Downloads"))
    ap.add_argument("--no-browser", action="store_true")
    a = ap.parse_args()

    Handler.downloads = os.path.abspath(os.path.expanduser(a.downloads))
    Handler.allowed_hosts = {f"127.0.0.1:{a.port}", f"localhost:{a.port}"}
    try:
        srv = http.server.ThreadingHTTPServer(("127.0.0.1", a.port), Handler)
    except OSError:
        url = f"http://127.0.0.1:{a.port}/{PAGE}"
        print(f"Port {a.port} is busy: the US tool is probably already running. Opening {url}")
        if not a.no_browser:
            webbrowser.open(url)
        return
    url = f"http://127.0.0.1:{a.port}/{PAGE}"
    print("US stock tool is running.")
    print(f"  Page:      {url}")
    print(f"  Watching:  {Handler.downloads} for nasdaq-52-week-new-highs-*.csv (read only)")
    print("  Stop it with Ctrl+C or by closing this window.")
    if not a.no_browser:
        threading.Timer(0.6, lambda: webbrowser.open(url)).start()
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print("\nStopped.")


if __name__ == "__main__":
    main()
