"""โครงของชุดและผม: สร้างจากรูปทรงร่างเดียวกัน ผ้าจึงพอดีตัวและขยับตรงกับผิว"""
import os
import numpy as np
import human as H
from human import D, SHOULDER, ELBOW, WRIST, UPPER, FORE, SKULL, BANDS, at_arm
from sdf import *
import base64
from pack import Pack, read, shade

ARM_LEN = UPPER + FORE
FULL = ((-.95, -.26, -.50), (.95, 1.35, .50))
def trunk(sex): return H.torso(sex)
def pants_base(sex): return union(H.torso(sex), mirror(H.leg(sex)), k=.075)
def shirt_base(sex, k=.06): return union(H.torso(sex), mirror(H.arm(sex)), k=k)
def above(y, tilt=0): return half((0, -1, tilt), (0, y, 0))
def below(y, tilt=0): return half((0, 1, tilt), (0, y, 0))
def sleeve(sex, t):
    """ตัดแขนเสื้อที่ระยะ t จากหัวไหล่ เฉพาะเนื้อที่เป็นของแขน ลำตัวและสะโพกไม่โดนตัด · t ติดลบ = วงแขนเสื้อกั๊ก"""
    return mirror(lambda p: smin2((p - SHOULDER) @ D - t, H.near_arm(sex, p) * .6, .02))
def arm_ring(sex, t, r, thick, wide=.0):
    """ขอบแขนเสื้อ/กำไล รอบแขนที่ระยะ t"""
    c = at_arm(t); e = np.cross(D, [0, 0, 1])
    pts = [c + (np.cos(a) * e + np.sin(a) * np.array([0, 0, 1])) * r for a in np.linspace(0, 2 * np.pi, 20, endpoint=False)]
    return mirror(tube(pts, thick, closed=True))
def hoop(y, w, d, thick, cz=0, n=28, power=2.3, wave=0):
    """ขอบรอบตัว เช่น คอเสื้อ ชายเสื้อ เข็มขัด"""
    a = np.linspace(0, 2 * np.pi, n, endpoint=False); s, c = np.sin(a), np.cos(a)
    pts = np.stack([np.sign(s) * np.abs(s) ** (2 / power) * w, y + wave * c, np.sign(c) * np.abs(c) ** (2 / power) * d + cz], 1)
    return tube(pts, thick, closed=True)
def leg_at(sex, y):
    """กลางขาซ้ายที่ความสูง y"""
    pts = np.array(H.leg_line(sex)); o = np.argsort(pts[:, 1]); return np.array([np.interp(y, pts[o, 1], pts[o, i]) if i != 1 else y for i in range(3)])
def leg_r(sex, y):
    pts = np.array(H.leg_line(sex)); o = np.argsort(pts[:, 1]); return np.interp(y, pts[o, 1], np.array(H.LEG_R[sex])[o])

_skull = {}
def on_skull(az, el, r=0, sex='m'):
    """จุดบนผิวกะโหลก: az 0 = หน้า 90 = ซ้ายของตัว · el องศาจากกลางหัว · r ลอยจากผิวเท่าไร"""
    f = _skull.setdefault(sex, H.head(sex)); a, e = np.radians(az), np.radians(el)
    d = np.array([np.sin(a) * np.cos(e), np.sin(e), np.cos(a) * np.cos(e)]); lo, hi = 0., .7
    for _ in range(24):
        m = (lo + hi) / 2
        if f((SKULL + d * m)[None])[0] < 0: lo = m
        else: hi = m
    return SKULL + d * (lo + r)
def lock(path, radii, r=.02, sex='m'):
    """ปอยผม: path = [(az, el, ลอย)...]"""
    pts = [on_skull(*p, sex=sex) if len(p) == 3 else on_skull(*p, r, sex=sex) for p in path]
    fine = np.linspace(0, len(pts) - 1, len(pts) * 3); idx = np.arange(len(pts)); pts = np.array(pts)
    return tube(np.stack([np.interp(fine, idx, pts[:, i]) for i in range(3)], 1), np.interp(fine, idx, radii))

class Wear:
    def __init__(self, kind, name, sex, tones, hide=()):
        self.sex, self.name, self.kind = sex, name, kind; self.pieces = []
        self.pack = Pack(kind=kind, name=name, tones=tones, hide=[BANDS.index(b) for b in hide])
    def add(self, f, slot, tris=1500, lo=FULL[0], hi=FULL[1], h=.0082, rigid=None, soft=1.0, sym=True, weigh=None, name='cloth'):
        self.pieces.append(dict(f=f, slot=slot, tris=tris, lo=lo, hi=hi, h=h, rigid=rigid, soft=soft, sym=sym, weigh=weigh, name=name)); return self
    def save(self, out, body=None, **extra):
        solids = [q['f'] for q in self.pieces] + [body or H.body(self.sex)]
        if extra: self.pack.meta.update(extra)
        merged = {}
        covers = [q['f'].solid for q in self.pieces if hasattr(q['f'], 'solid')]
        if covers:  # ผิวที่อยู่ใต้ผ้าลึกพอทั้งสามมุมไม่ต้องวาด จึงทะลุผ้าไม่ได้
            v, t, a, b = read(os.path.join(os.path.dirname(out), f'body-{self.sex}.bin'), 'body')
            under = np.zeros(len(v), bool)
            for f in covers: under |= f(v) < -.0065
            self.pack.meta['cover'] = base64.b64encode(np.packbits(under[t[a:b]].all(1), bitorder='little').tobytes()).decode()
        for q in self.pieces:
            v, t, n = mesh(q['f'], q['lo'], q['hi'], q['h'], q['tris'], q['sym'])
            if q['weigh']: w = q['weigh'](v)
            elif q['rigid']:
                w = np.zeros((len(v), len(H.BONES))); b = q['rigid']
                if b in H.IDX: w[:, H.IDX[b]] = 1
                else: w[v[:, 0] >= 0, H.IDX[b + 'l']] = 1; w[v[:, 0] < 0, H.IDX[b + 'r']] = 1
            else: w = H.weights(v, self.sex, q['soft'])
            ao = np.ones(len(v))
            for f in solids:  # เงาซอกจากทุกชิ้นรวมกัน ชิ้นที่ซ้อนกันจึงดูติดกันจริง
                ao = np.minimum(ao, shade(f, v, n))
            merged.setdefault(q['name'], []).append((v, t, n, w, q['slot'], ao))
        for name, parts in merged.items():
            base = np.cumsum([0] + [len(x[0]) for x in parts])
            self.pack.add(name, np.concatenate([x[0] for x in parts]), np.concatenate([x[1] + b for x, b in zip(parts, base)]), np.concatenate([x[2] for x in parts]),
                          np.concatenate([x[3] for x in parts]), np.concatenate([np.full(len(x[0]), x[4]) for x in parts]), np.concatenate([x[5] for x in parts]))
        return self.pack.save(out)
