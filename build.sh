#!/bin/sh
# Gera out/playtv.zip para sideload na Roku
set -e
cd "$(dirname "$0")"
# A Roku real trava se roUrlTransfer for criado fora de uma Task (o simulador não acusa)
if grep -rn 'CreateObject("roUrlTransfer")' components source | grep -v 'components/tasks/' ; then
  echo "ERRO: roUrlTransfer usado fora de components/tasks/ (proibido na tela principal da Roku)"; exit 1
fi
mkdir -p out
rm -f out/playtv.zip
zip -r -9 out/playtv.zip manifest source components images fonts sounds -x "*.DS_Store"
echo "out/playtv.zip"
