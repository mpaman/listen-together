"""อ่านผลจากหน้า wear-check: ภาพแผ่นหรือจำนวนพิกเซลที่มองทะลุ"""
import re, base64, sys, html, json
d = open(sys.argv[1], encoding='utf-8').read(); out = sys.argv[2] if len(sys.argv) > 2 else ''
shot = re.search(r'data-shot="data:image/jpeg;base64,([^"]+)', d); found = re.search(r'data-found="([^"]*)', d); err = re.search(r'data-error="([^"]*)', d)
if shot: open(out, 'wb').write(base64.b64decode(shot.group(1))); print('ok', out)
elif found:
    r = json.loads(html.unescape(found.group(1))); total = sum(sum(v.values()) for v in r['found'].values())
    top = sorted(((sum(v.values()), k, max(v, key=v.get), max(v.values())) for k, v in r['found'].items()), reverse=True)
    print(f"{r['fit']}-{'mf'[r['sex']]}: {total} |", ' '.join(f'{k}:{n}(@{a}={m})' for n, k, a, m in top[:12]))
else: print('FAIL', html.unescape(err.group(1)) if err else d[-500:])
