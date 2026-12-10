#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DEST="$ROOT/ios/WebApp"
mkdir -p "$DEST/assets"
files=(index.html styles.css fit-shell.js app.js routines.js meals.js meal-tools.js habit-tools.js activity-provider.js manifest.webmanifest)
assets=(icon.svg wejdan-w-reversed.svg icon-192.png icon-512.png apple-touch-icon.png)
for name in "${files[@]}"; do install -m 0644 "$ROOT/$name" "$DEST/$name"; done
for name in "${assets[@]}"; do install -m 0644 "$ROOT/assets/$name" "$DEST/assets/$name"; done
# The bundle is generated, never committed. A marker makes native mode explicit
# in HTML before JS initializes; no remote pages get a native capability.
sed 's/<html lang="ar" dir="rtl">/<html lang="ar" dir="rtl" data-fit-host="ios">/' "$ROOT/index.html" > "$DEST/index.html"
cmp -s "$ROOT/app.js" "$DEST/app.js"
