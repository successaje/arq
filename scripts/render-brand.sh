#!/usr/bin/env bash
# Render docs/brand/cover.html with headless Chrome:
#   docs/brand/cover.png      3200x1800 (16:9 project cover, 2x for sharpness)
#   apps/web/public/og.png    1200x630  (link preview for social cards)
set -euo pipefail
cd "$(dirname "$0")/.."
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
SRC="file://$PWD/docs/brand/cover.html"
render() { # url width height scale out
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars --allow-file-access-from-files \
    --virtual-time-budget=4000 --force-device-scale-factor="$4" --window-size="$2,$3" \
    --screenshot="$5" "$1" >/dev/null 2>&1
  echo "wrote $5"
}
render "$SRC" 1600 900 2 docs/brand/cover.png
render "$SRC?size=og" 1200 630 1 apps/web/public/og.png
