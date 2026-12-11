#!/bin/bash
# Builds the portable .exe of Ring of The Beakeds, from the game in the folder above
# (index.html + js/ + music/). Works on Linux, macOS and Windows (Git Bash); needs Node.js 18+ and internet the first time.
# Output: windows/build/RingOfTheBeakeds-Portable-<version>.exe
set -eo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
GAME="$(dirname "$HERE")"
OUT="$HERE/build"
STAGE="$OUT/stage"

command -v node >/dev/null || { echo "Missing Node.js (https://nodejs.org)" >&2; exit 1; }
[ -d "$HERE/node_modules/electron-builder" ] || (cd "$HERE" && npm install --no-audit --no-fund)

rm -rf "$OUT"
mkdir -p "$STAGE/game"
cp "$HERE"/app/* "$STAGE/"
mkdir -p "$STAGE/build" && cp "$HERE"/res/icon.* "$STAGE/build/"   # the installer's icon (icon.ico) and the app icon (icon.png)
# The game itself: only what the page loads (no tests, no docs, not this folder): the page, its scripts and its music.
cp "$GAME/index.html" "$STAGE/game/"
cp -r "$GAME/js" "$STAGE/game/"
cp -r "$GAME/music" "$STAGE/game/"

cd "$HERE"
npx electron-builder --projectDir "$STAGE" --win portable --x64 --config "$HERE/builder.json" \
  -c.electronVersion="$(node -p "require('./node_modules/electron/package.json').version")"

mv "$STAGE/dist"/*.exe "$OUT/"
rm -rf "$STAGE"
ls -lh "$OUT"/*.exe
