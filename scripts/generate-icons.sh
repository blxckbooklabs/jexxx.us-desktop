#!/usr/bin/env bash
# Regenerate app icons from the jexxx.us wing6 orb (favicon / hero asset).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SRC="${ORB_SRC:-$ROOT/../jexxx.us/public/images/wing6_orb.png}"
BUILD="$ROOT/build"

if [[ ! -f "$SRC" ]]; then
  echo "Source orb not found: $SRC" >&2
  exit 1
fi

mkdir -p "$BUILD/icon.iconset"
for size in 16 32 128 256 512; do
  sips -z "$size" "$size" "$SRC" --out "$BUILD/icon.iconset/icon_${size}x${size}.png" >/dev/null
  sips -z $((size * 2)) $((size * 2)) "$SRC" --out "$BUILD/icon.iconset/icon_${size}x${size}@2x.png" >/dev/null
done

iconutil -c icns "$BUILD/icon.iconset" -o "$BUILD/icon.icns"
sips -z 512 512 "$SRC" --out "$BUILD/icon.png" >/dev/null

if command -v magick >/dev/null 2>&1; then
  magick "$SRC" -define icon:auto-resize=256,128,64,48,32,16 "$BUILD/icon.ico"
elif command -v convert >/dev/null 2>&1; then
  convert "$SRC" -define icon:auto-resize=256,128,64,48,32,16 "$BUILD/icon.ico"
else
  echo "ImageMagick not found; skipping icon.ico (Windows builds need it)." >&2
fi

echo "Generated icons in $BUILD"