#!/bin/bash
# Double-click this file (Mac) to start the US stock tool.
# It runs us_server.py from this folder and opens the page in your browser.
# Keep this window open while you use the page; close it (or press Ctrl+C) to stop.
cd "$(dirname "$0")" || exit 1
exec python3 us_server.py "$@"
