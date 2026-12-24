"""blender --background --factory-startup --python-exit-code 1 --python build_body.py -- <โฟลเดอร์ออก> [m|f]"""
import sys, os, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import human as H
from sdf import *
from pack import Pack, shade
ARGS = sys.argv[sys.argv.index('--') + 1:]; OUT = ARGS[0]; os.makedirs(OUT, exist_ok=True)

def warm(p, sex):
    """แก้ม จมูก หู ศอก เข่า ปลายนิ้ว อมชมพู ผิวจึงดูมีเลือดฝาด"""
    q = np.abs(p) * [1, 0, 0] + p * [0, 1, 1]; k = np.zeros(len(p))
    for c, r, a in ((H.SKULL + [.200, -.125, .240], .11, .75 if sex == 'f' else .5), (H.SKULL + [0, -.092, .34], .035, .30), (H.SKULL + [.36, -.07, 0], .07, .6),
                    (H.ELBOW - H.BACKHAND * .0 - [0, 0, .05], .07, .35), (H.KNEE + [-.01, 0, .07], .08, .35), (H.WRIST + H.D * .22, .08, .4), ((.17, -.18 - H.TALL, .16), .06, .35)):
        k = np.maximum(k, a * np.exp(-((q - c) ** 2).sum(1) / (r * r * .5)))
    return k
for sex in (ARGS[1:] or ['m', 'f']):
    t0 = time.time(); pk = Pack(kind='body', sex=sex)
    core = H.body(sex)
    for grip in (False, True):
        f = H.body(sex, grip)
        if grip:  # มือกำแยกชิ้น สลับกับมือแบได้โดยไม่ต้องโหลดร่างใหม่
            v, t, n = mesh(f, (-.95, .38, -.22), (.95, .78, .22), .0075, 26000)
            at = (np.abs(v) * [1, 0, 0] + v * [0, 1, 1] - H.SHOULDER) @ H.D; keep = ((at > H.UPPER + H.FORE - .045) & (np.abs(v[:, 0]) > .42))[t].all(1) & (v[t][:, :, 1] < 1).all(1); t = t[keep]; used = np.unique(t); re = np.full(len(v), -1); re[used] = np.arange(len(used)); v, n, t = v[used], n[used], re[t]
            group = (v[t][:, :, 0].mean(1) < 0).astype(int)
        else:
            v, t, n = mesh(f, (-.95, H.FLOOR - .03, -.42), (.95, 2.05, .46), .0095, 12500)
            g = H.bands(v)[t]; group = np.sort(g, 1)[:, 1]; group[(g == H.BANDS.index('handr')).sum(1) >= 2] = H.BANDS.index('handr')
        pk.add('grip' if grip else 'body', v, t, n, H.weights(v, sex), 0, shade(f, v, n), warm(v, sex), group)
    print('BUILT', sex, pk.save(os.path.join(OUT, f'body-{sex}.bin')), round(time.time() - t0, 1), 's')
