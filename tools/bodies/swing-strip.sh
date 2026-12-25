#!/bin/bash
# swing-strip.sh <out.jpg> <อาชีพ> <เพศ 0|1> '<rows json>' [query เพิ่ม]
C="/c/Program Files/Google/Chrome/Application/chrome.exe"; T=$(mktemp -d); R=$(python -c "import urllib.parse,sys;print(urllib.parse.quote(sys.argv[1]))" "$4")
"$C" --headless=new --user-data-dir="$(cygpath -m $T/u)" --window-size=1700,1700 --virtual-time-budget=60000 --dump-dom "http://127.0.0.1:${PORT:-3177}/lab/swing-strip.html?cls=$2&sex=$3&rows=$R&$5" > "$T/dom.txt" 2>/dev/null
python -X utf8 "$(dirname "$0")/wear_check_read.py" "$(cygpath -m $T/dom.txt)" "$1"; rm -rf "$T"
