#!/bin/sh
# Gera out/playtv.zip para sideload na Roku
set -e
cd "$(dirname "$0")"
mkdir -p out
rm -f out/playtv.zip
zip -r -9 out/playtv.zip manifest source components images fonts sounds -x "*.DS_Store"
echo "out/playtv.zip"
