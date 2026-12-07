#!/bin/sh
# Gera os PDFs da documentação a partir dos HTML em docs/src (requer Google Chrome).
cd "$(dirname "$0")" || exit 1
CHROME="${CHROME:-/c/Program Files/Google/Chrome/Application/chrome.exe}"
for doc in manual-do-usuario arquitetura-do-sistema; do
  "$CHROME" --headless=new --disable-gpu --no-pdf-header-footer \
    --print-to-pdf="$(pwd -W 2>/dev/null || pwd)/$doc.pdf" "file:///$(pwd -W 2>/dev/null || pwd)/src/$doc.html"
done
