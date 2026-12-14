#!/bin/sh
# Builds the final Firefox version (retirement notice + self-uninstall) into dist/.
set -e
cd "$(dirname "$0")/.."
version=$(python3 -c "import json;print(json.load(open('retire/manifest.json'))['version'])")
out="dist/amazon-no-sponsored-$version-firefox.zip"
stage=$(mktemp -d)
cp retire/manifest.json retire/background.js retire/retired.html retire/retired.js "$stage/"
mkdir "$stage/icons" && cp icons/icon16.png icons/icon48.png icons/icon128.png "$stage/icons/"
rm -f "$out"
(cd "$stage" && zip -qrX - .) > "$out"
rm -rf "$stage"
echo "$out"
