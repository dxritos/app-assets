#!/bin/sh
# Gera out/nexotv.zip para sideload na Roku.
# Versão: major.minor do manifest + build = número de commits (muda sozinho a cada versão).
set -e
cd "$(dirname "$0")"
# A Roku real trava se roUrlTransfer for criado fora de uma Task (o simulador não acusa)
if grep -rn 'CreateObject("roUrlTransfer")' components source | grep -v 'components/tasks/' ; then
  echo "ERRO: roUrlTransfer usado fora de components/tasks/ (proibido na tela principal da Roku)"; exit 1
fi
# Também só em Task: roFileSystem (na tela principal a Roku congela o app)
if grep -rn 'CreateObject("roFileSystem")' components source | grep -v 'components/tasks/' ; then
  echo "ERRO: roFileSystem usado fora de components/tasks/ (proibido na tela principal da Roku)"; exit 1
fi
BUILD=$(git rev-list --count HEAD 2>/dev/null || echo 0)
STAMP="$(date +%Y%m%d)$BUILD"
STAGE=$(mktemp -d)
cp -R manifest source components images fonts sounds "$STAGE"/
sed -i "s/^build_version=.*/build_version=$BUILD/" "$STAGE/manifest"
sed -i "s/return \"[0-9]*\" ' APP_BUILD/return \"$STAMP\" ' APP_BUILD/" "$STAGE/components/Utils.brs"
mkdir -p out
rm -f out/nexotv.zip
OUT="$PWD/out/nexotv.zip"
(cd "$STAGE" && zip -qr -9 "$OUT" manifest source components images fonts sounds -x "*.DS_Store")
rm -rf "$STAGE"
V=$(grep -E '^(major|minor)_version' manifest | cut -d= -f2 | paste -sd.)
echo "out/nexotv.zip  (versão $V.$BUILD)"
