"""เครื่องมือเล็กที่ทุกชุดใช้ร่วมกัน"""
import numpy as np
from parts import *

def tone(hex, finish='cloth', glow=0, key=None, kind=None, color=None, size=.1, width=.3):
    return [hex, finish, glow, key, dict(kind=kind, color=color, size=size, width=width) if kind else None]
def wear(name, sex, *tones): return Wear('outfit', name, sex, list(tones))
WAIST = {'m': .186, 'f': .172}

def on(g, x, y, out=.004):
    """จุดบนหน้าเสื้อ g ลอยขึ้นมา out"""
    return front(g.outer, x, y) + [0, 0, out]
def line(g, ys, r, x=0., out=.0): return tube([on(g, x, y, out) for y in np.linspace(*ys, 9)], r)
def studs(g, ys, r, x=0.): return union(*[ball(on(g, x, y, .001), (r, r, r * .55)) for y in ys])

def base(sex):
    """ชุดรองพื้น ใช้ตอนตรวจร่างเปล่า"""
    w = wear('base', sex, tone('#f3efe8', 'knit'), tone('#5b6b86'))
    w.add(vest(sex, .010, .56), 0, 2400)
    w.add(pants(sex, .017, .655, .285), 1, 2600)
    return w
