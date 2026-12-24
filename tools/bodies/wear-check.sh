#!/bin/bash
# ตรวจชุด: wear-check.sh count <ชุด-เพศ>...        นับพิกเซลที่มองทะลุ
#          wear-check.sh sheet <out.jpg> <ชุด-เพศ> '[["run1",40,"torso"],...]' [query เพิ่ม]
C="/c/Program Files/Google/Chrome/Application/chrome.exe"
dom() { local T=$(mktemp -d); "$C" --headless=new --user-data-dir="$(cygpath -m $T/u)" --window-size=1700,1700 --virtual-time-budget=240000 --dump-dom "http://127.0.0.1:${PORT:-3177}/lab/wear-check.html?$1" > "$T/dom.txt" 2>/dev/null; python -X utf8 "$(dirname "$0")/wear_check_read.py" "$(cygpath -m $T/dom.txt)" "$2"; rm -rf "$T"; }
sx() { [ "${1##*-}" = f ] && echo 1 || echo 0; }
if [ "$1" = count ]; then shift
  for j in "$@"; do dom "fit=${j%-*}&sex=$(sx $j)&mode=count" & while [ $(jobs -r | wc -l) -ge 4 ]; do sleep .2; done; done; wait
else dom "fit=${3%-*}&sex=$(sx $3)&mode=sheet&cells=$(python -c "import urllib.parse,sys;print(urllib.parse.quote(sys.argv[1]))" "$4")&$5" "$2"; fi
