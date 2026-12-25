#!/usr/bin/env bash
# ถ่ายภาพแล็บ (ต้องเปิด server.mjs ไว้ก่อน): shot.sh <ชื่อไฟล์> "<พารามิเตอร์>"
# ใช้การ์ดจอจริง (ANGLE d3d11) เพราะตัววาดด้วย CPU ช้าและสีของแสงฟุ้งต่างจากเครื่องจริง
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
TMP="$(mktemp -d)"
"/c/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist \
  --user-data-dir="$(cygpath -w "$TMP/p")" --window-size=1200,900 --virtual-time-budget=60000 --enable-logging=stderr --v=0 \
  --dump-dom "http://127.0.0.1:3188/lab/shot.html?$2" >"$TMP/dom.html" 2>"$TMP/log.txt"
grep -E "CONSOLE" "$TMP/log.txt" | grep -v "GPU stall\|favicon" | cut -c1-600 | head -8
PYTHONIOENCODING=utf8 python - "$(cygpath -w "$TMP/dom.html")" "$(cygpath -w "$HERE/shots/$1.jpg")" <<'PY'
import sys, re, base64
s = open(sys.argv[1], encoding='utf8').read()
e = re.search(r'data-error="([^"]*)"', s)
if e: print('ERROR', e.group(1)[:900])
c = re.search(r'data-calls="([^"]*)"', s)
if c: print('calls', c.group(1))
m = re.search(r'data-shot="data:image/jpeg;base64,([^"]+)"', s)
if m: open(sys.argv[2], 'wb').write(base64.b64decode(m.group(1))); print('ok', sys.argv[2])
else: print('no shot', len(s))
PY
rm -rf "$TMP" 2>/dev/null || true
