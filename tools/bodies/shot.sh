#!/bin/bash
# bash tools/bodies/shot.sh <out.jpg> '<json shots>' [query เพิ่ม]
C="/c/Program Files/Google/Chrome/Application/chrome.exe"; T=$(mktemp -d)
S=$(python -c "import urllib.parse,sys;print(urllib.parse.quote(sys.argv[1]))" "$2")
"$C" --headless=new --user-data-dir="$(cygpath -m $T)" --window-size=1700,1700 --virtual-time-budget=90000 --dump-dom "http://127.0.0.1:3177/lab/lab.html?s=$S&${3:-}" > $T/dom.txt 2>/dev/null
python - "$(cygpath -m $T/dom.txt)" "$1" <<'PY'
import re,base64,sys,html
d=open(sys.argv[1],encoding='utf-8').read(); m=re.search(r'data-shot="data:image/jpeg;base64,([^"]+)',d)
if m: open(sys.argv[2],'wb').write(base64.b64decode(m.group(1))); print('ok',sys.argv[2])
else: e=re.search(r'data-error="([^"]*)',d); print('FAIL',html.unescape(e.group(1)) if e else d[-600:])
PY
rm -rf "$T"
