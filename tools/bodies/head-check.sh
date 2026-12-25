#!/bin/bash
# bash tools/bodies/head-check.sh <out.jpg> '<json cells>' ['<json base>'] [query เพิ่ม]
C="/c/Program Files/Google/Chrome/Application/chrome.exe"; T=$(mktemp -d); D="$(dirname "$0")"
Q=$(python -c "import urllib.parse as u,sys;print('cells='+u.quote(sys.argv[1])+'&base='+u.quote(sys.argv[2] or '{}'))" "$2" "${3:-}")
"$C" --headless=new --user-data-dir="$(cygpath -m $T/u)" --window-size=1900,1700 --virtual-time-budget=240000 --dump-dom "http://127.0.0.1:${PORT:-3177}/lab/head-check.html?$Q&${4:-}" > "$T/dom.txt" 2>/dev/null
python -X utf8 "$D/wear_check_read.py" "$(cygpath -m $T/dom.txt)" "$1"; rm -rf "$T"
