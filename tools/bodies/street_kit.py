"""เครื่องมือเย็บรายละเอียดของชุดลำลองและกีฬา
แถบ เชือก แผ่นแปะ และตะเข็บ สร้างเป็นผิวตามแนวเส้นบนผ้าโดยตรง ไม่ผ่านตาข่ายสามมิติ
เพราะชิ้นที่หนาแค่ 4-8 มม. บางกว่าช่องตาข่าย ขอบจึงเป็นฟันเลื่อยทุกครั้งที่ปั้นแบบก้อน"""
import numpy as np
import wear as _wear
from parts import *
from cut_kit import *
from sdf import _len

# ---------- ผิวสำเร็จรูป ----------
class Ready:
    """ผิวที่คิดจุดไว้แล้ว ใส่ใน Wear.add ได้เหมือนรูปทรงทั่วไป"""
    def __init__(self, v, t, n): self.v, self.t, self.n = v, t, n
    def __call__(self, p): return np.full(len(p), 9.)  # บางเกินกว่าจะบังแสง ไม่ต้องคิดเงาซอก
_mesh = _wear.mesh
def _mesh_or_ready(f, *a, **k): return (f.v, f.t, f.n) if isinstance(f, Ready) else _mesh(f, *a, **k)
_wear.mesh = _mesh_or_ready  # Wear.save เรียก mesh จากโมดูลตัวเอง จึงต้องต่อสายตรงนี้

class Soft(Wear):
    """ชุดแขนขายาว: ข้อพับโค้งกว้างกว่าผิวหนัง 25% ผ้าหนาจึงไม่พับกลับด้านที่ศอกและหลังเข่า"""
    def add(self, f, slot, *a, soft=1.25, **k): return super().add(f, slot, *a, soft=soft, **k)
def soft_wear(name, sex, *tones): return Soft('outfit', name, sex, list(tones))

def join(*parts):
    parts = [q for q in parts if q is not None]; at = np.cumsum([0] + [len(q.v) for q in parts])
    return Ready(np.concatenate([q.v for q in parts]), np.concatenate([q.t + b for q, b in zip(parts, at)]), np.concatenate([q.n for q in parts]))
def flip(q): return Ready(q.v * [-1, 1, 1], q.t[:, ::-1], q.n * [-1, 1, 1])
def both(*parts):
    """ปั้นฝั่งซ้ายฝั่งเดียว ได้สองฝั่ง"""
    q = join(*parts); q.v[:, 0] = np.maximum(q.v[:, 0], .0025)  # ชายกางเกงที่ล้ำเส้นกลางจะไปเกาะขาอีกข้างแล้วยืดเป็นแผ่น
    return join(q, flip(q))

def _finish(v, t, outward):
    """หันหน้าออกและเฉลี่ยเส้นตั้งฉากตามพื้นที่ หน้าแถบจึงเรียบ ขอบจึงมน"""
    face = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]); size = _len(face)
    t, face = t[size > 1e-10], face[size > 1e-10]
    if (face * outward[t].mean(1)).sum() < 0: t, face = t[:, ::-1], -face
    n = np.zeros_like(v)
    for i in range(3): np.add.at(n, t[:, i], face)
    return Ready(v, t, n / np.maximum(_len(n)[:, None], 1e-12))
def grid(P, N, around=False, across=False):
    """P (แถว, หลัก, 3) → ผิว · around = แถวสุดท้ายต่อแถวแรก · across = หลักสุดท้ายต่อหลักแรก"""
    u, c = P.shape[:2]; i, j = np.meshgrid(np.arange(u if around else u - 1), np.arange(c if across else c - 1), indexing='ij')
    a, b, d, e = i * c + j, (i + 1) % u * c + j, i * c + (j + 1) % c, (i + 1) % u * c + (j + 1) % c
    t = np.concatenate([np.stack([a, b, d], -1).reshape(-1, 3), np.stack([b, e, d], -1).reshape(-1, 3)])
    return _finish(P.reshape(-1, 3), t, N.reshape(-1, 3))

# ---------- หาจุดบนผ้า ----------
def slope(f, p, e=.0012):
    """ค่าและทิศชันของผิวด้วย 4 ครั้ง เร็วกว่าคิดสองฝั่งซึ่งใช้ 7 ครั้ง เพราะที่นี่เรียกเป็นแสนจุด"""
    d = f(p); g = np.stack([f(p + np.eye(3)[i] * e) - d for i in range(3)], -1); return d, g / np.maximum(_len(g)[:, None], 1e-12)
def snap(f, p, n=5):
    """ดึงจุดลงผิวผ้าที่ใกล้ที่สุด"""
    p = np.array(np.atleast_2d(p), float)
    for _ in range(n): d, g = slope(f, p); p -= g * np.clip(d, -.03, .03)[:, None]
    return p
def ray(f, o, d, far=.5, n=60):
    """จุดแรกที่ลำแสงข้ามผิวผ้า ยิงจากข้างในหรือข้างนอกก็ได้ · ก้าวตามระยะถึงผิว จึงใช้ไม่กี่รอบ"""
    d = np.atleast_2d(np.asarray(d, float)); d = d / _len(d)[:, None]; o = np.broadcast_to(np.asarray(o, float), d.shape); v = f(o + 0.); inside = v < 0
    lo, hi, live = np.zeros(len(d)), np.zeros(len(d)), np.ones(len(d), bool)
    for _ in range(n):
        i = np.nonzero(live)[0]
        if not len(i): break
        hi[i] = lo[i] + np.clip(np.abs(v[i]) * .8, .0025, .06); w = f(o[i] + d[i] * hi[i, None]); same = (w < 0) == inside[i]
        lo[i[same]] = hi[i[same]]; v[i[same]] = w[same]; live[i[~same]] = False; live[lo >= far] = False
    for _ in range(9): m = (lo + hi) / 2; same = (f(o + d * m[:, None]) < 0) == inside; lo, hi = np.where(same, m, lo), np.where(same, hi, m)
    return o + d * np.minimum(lo, far)[:, None]
def face(f, x, y, side=1):
    """จุดบนหน้าอก (side=1) หรือหลัง (-1) ที่ (x, y)"""
    x, y = np.broadcast_arrays(np.atleast_1d(np.asarray(x, float)), np.asarray(y, float)); o = np.stack([x, y, np.full(len(x), .5 * side)], 1)
    return ray(f, o, np.broadcast_to([0, 0, -side], o.shape), .6, 120)
def turn(a): return np.stack([np.sin(a), 0 * a, np.cos(a)], 1)
def around(f, y, a, x=0., z=0.):
    """รอบลำตัวที่ความสูง y · a = มุม 0 หน้า 90 องศา = ซ้ายของตัว"""
    a, y = (q + 0. for q in np.broadcast_arrays(np.atleast_1d(np.radians(np.asarray(a, float))), np.asarray(y, float))); return ray(f, np.stack([0 * a + x, y, 0 * a + z], 1), turn(a), .5, 110)
RING = np.arange(0, 360, 4.)
def on_leg(f, sex, y, a):
    """รอบขาซ้าย · มุมเหมือน around"""
    y, a = np.broadcast_arrays(np.atleast_1d(np.asarray(y, float)), np.asarray(a, float)); o = np.array([leg_at(sex, v) for v in y])
    return ray(f, o, turn(np.radians(a)), .3, 80)
def on_sleeve(f, t, a, far=.17):
    """รอบแขนซ้ายที่ระยะ t จากหัวไหล่ · 0 = หลังแขน (บน) 90 = ด้านหน้า"""
    t, a = np.broadcast_arrays(np.atleast_1d(np.asarray(t, float)), np.radians(np.asarray(a, float)))
    return ray(f, SHOULDER + D * t[:, None], np.cos(a)[:, None] * H.BACKHAND + np.sin(a)[:, None] * np.array([0, 0, 1.]), far, 60)
def rim(f, hole, deg):
    """เส้นขอบคอเสื้อ: แนวที่ผิวผ้าตัดกับรูคอ"""
    a = np.radians(np.asarray(deg, float)); p = np.array(NECK) + turn(a) * .13 - [0, .06, 0]
    for _ in range(24): p = snap(hole, snap(f, p, 1), 1)
    return snap(f, p, 3)

def resample(p, step, closed=False):
    p = np.asarray(p, float).reshape(-1, 3); q = np.vstack([p, p[:1]]) if closed else p
    s = np.concatenate([[0], np.cumsum(_len(np.diff(q, axis=0)))]); n = max(2, int(round(s[-1] / step)) + (0 if closed else 1))
    at = np.linspace(0, s[-1], n, endpoint=not closed); return np.stack([np.interp(at, s, q[:, i]) for i in range(3)], 1)
def curve(points, n=10):
    """เส้นโค้งเรียบผ่านทุกจุด (Catmull-Rom)"""
    p = np.asarray(points, float); q = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]]); t = np.linspace(0, 1, n, endpoint=False)[:, None]; out = []
    for a, b, c, d in zip(q, q[1:], q[2:], q[3:]): out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3))
    return np.vstack(out + [p[-1:]])
def tangents(p, closed): 
    d = np.roll(p, -1, 0) - np.roll(p, 1, 0) if closed else np.gradient(p, axis=0)
    return d / np.maximum(_len(d)[:, None], 1e-12)

# ---------- แถบ เชือก แผ่นแปะ ตะเข็บ ----------
FLAT = [(-1, None), (-1, .5), (-.84, 1), (0, 1.03), (.84, 1), (1, .5), (1, None)]
WRAP = FLAT + [(-.5, None)]  # มีผนังด้านในด้วย มองจากปลายแขนหรือใต้ชายเสื้อแล้วไม่เห็นช่องกลวง
WELT = [(-1, None), (-.8, .75), (0, 1), (.8, .75), (1, None)]
def tape(f, path, hw, out=.006, sec=FLAT, closed=False, step=.018, sink=.006, toward=None, ribs=None):
    """แถบผ้าเย็บทับบนผิว f ตามแนวเส้น · hw = ครึ่งกว้าง · toward = ทิศที่ด้าน +1 ของหน้าตัดหันไป · ribs = (จำนวนร่อง, ความลึก)"""
    p = snap(f, resample(path, step, closed), 3); n = slope(f, p)[1]; b = np.cross(tangents(p, closed), n); b /= np.maximum(_len(b)[:, None], 1e-9)
    if toward is not None: b *= np.sign((b @ np.asarray(toward, float)) + 1e-9)[:, None]
    wide = np.broadcast_to(np.interp(np.linspace(0, 1, len(p)), np.linspace(0, 1, len(hw)), hw) if np.ndim(hw) else hw, len(p))
    if sec is FLAT and wide.max() < .0052: sec = WELT
    if sec is not WELT and wide.max() < .014: sec = [q for q in sec if q[0] != 0]  # แถบแคบไม่ต้องมีเส้นกลาง
    P, N, flat_, tall = [], [], [], np.ones(len(p)) if ribs is None else 1 + ribs[1] * np.cos(np.arange(len(p)) / len(p) * 2 * np.pi * ribs[0])
    for s, h in sec:
        q = snap(f, p + b * (s * wide)[:, None], 2); m = slope(f, q)[1]
        P.append(q + m * (np.full(len(p), -sink) if h is None else h * out * tall)[:, None]); N.append(m + b * s * .8); flat_.append(q - m * sink)
    P, N, flat_ = (np.stack(x, 1) for x in (P, N, flat_))
    if not closed: P = np.concatenate([flat_[:1], P, flat_[-1:]]); N = np.concatenate([N[:1], N, N[-1:]])
    return grid(P, N, around=closed)
def cord(path, r, closed=False, f=None, lift=0., sides=6, step=None, squash=1.):
    """เชือก ท่อ หรือกุ๊นผ้าหน้าตัดกลม ปลายมน · f = ผ้าที่แนบ lift = ยกพ้นผิว · squash = บี้ให้แบนตามแนวตั้งฉาก"""
    p = resample(path, step or max(np.max(r) * 2.2, .012), closed); r = np.interp(np.linspace(0, 1, len(p)), np.linspace(0, 1, np.size(r)), np.atleast_1d(r))
    if f is not None: p = snap(f, p); up = slope(f, p)[1]; p = p + up * lift
    t = tangents(p, closed)
    if f is None:
        up = np.zeros_like(p); u = np.cross(t[0], [.3, .2, 1.])
        for i in range(len(p)): u = u - t[i] * (u @ t[i]); u /= max(np.linalg.norm(u), 1e-9); up[i] = u
    b = np.cross(t, up); b /= np.maximum(_len(b)[:, None], 1e-9); up = np.cross(b, t)
    if not closed:  # ปลายมนด้วยวงเล็กลงสองวง
        ends = lambda x, y: np.concatenate([y[:1], y[:1], x, y[-1:], y[-1:]]); a, z = t[:1] * r[0], t[-1:] * r[-1]
        p = np.concatenate([p[:1] - a, p[:1] - a * .6, p, p[-1:] + z * .6, p[-1:] + z]); b, up = ends(b, b), ends(up, up); r = np.concatenate([[r[0] * .02, r[0] * .75], r, [r[-1] * .75, r[-1] * .02]])
    a = np.linspace(0, 2 * np.pi, sides, endpoint=False); N = np.cos(a)[None, :, None] * b[:, None] + np.sin(a)[None, :, None] * up[:, None] * squash
    return grid(p[:, None] + N * r[:, None, None], N, around=closed, across=True)

PAD = [(1, None), (1, .55), (.90, 1), (.5, 1.04), (0, 1.06)]
BUTTON = [(1, None), (1, .6), (.84, 1), (.60, .62), (0, .62)]
def patch(f, at, shape, out=.006, rings=PAD, up=(0, 1, 0), sink=.006, lean=0.):
    """แผ่นรูปอะไรก็ได้แปะแนบผ้าที่จุด at · shape = ขอบ (M,2) ในหน่วยจริง แกนตั้งชี้ตาม up · lean = เอียงกี่องศา"""
    at = snap(f, np.atleast_2d(at)); n = slope(f, at)[1][0]; v = np.asarray(up, float) - n * (np.asarray(up, float) @ n); v /= np.linalg.norm(v); u = np.cross(v, n)
    k = np.radians(lean); u, v = u * np.cos(k) + v * np.sin(k), v * np.cos(k) - u * np.sin(k); c = shape.mean(0); P, N = [], []
    for s, h in rings:
        q = c + (shape - c) * s; q = snap(f, at + q[:, :1] * u + q[:, 1:] * v, 4); m = slope(f, q)[1]; P.append(q + m * (-sink if h is None else h * out)); N.append(m)
    return grid(np.stack(P), np.stack(N), across=True)
def oval(rx, ry=None, m=16): a = np.linspace(0, 2 * np.pi, m, endpoint=False); return np.stack([np.sin(a) * rx, np.cos(a) * (ry or rx)], 1)
def poly(points, r=.006, m=30):
    """รูปหลายเหลี่ยมมุมมน"""
    p = np.asarray(points, float); prev, nxt = np.roll(p, 1, 0), np.roll(p, -1, 0); out = []
    for a, b, c in zip(prev, p, nxt):
        i, o = (a - b) / np.linalg.norm(a - b), (c - b) / np.linalg.norm(c - b)
        out += [(1 - t) ** 2 * (b + i * r) + 2 * t * (1 - t) * b + t * t * (b + o * r) for t in (0, .5, 1)]
    q = np.array(out); return resample(np.c_[q, 0 * q[:, 0]], np.linalg.norm(np.roll(q, -1, 0) - q, axis=1).sum() / m, True)[:, :2]
def rrect(w, h, r=.008, m=26): return poly([(-w, h), (w, h), (w, -h), (-w, -h)], r, m)
def star(r, m=5, inner=.45): a = np.arange(2 * m) * np.pi / m; k = np.where(np.arange(2 * m) % 2, r * inner, r); return poly(np.stack([np.sin(a) * k, np.cos(a) * k], 1), r * .06, 30)
def button(f, at, r=.011, out=.007): return patch(f, at, oval(r, m=11), out, BUTTON)
def frame(f, at, shape, r, lift=.004, up=(0, 1, 0)):
    """กรอบโลหะหรือกุ๊นรอบแผ่น: เชือกตามขอบ shape"""
    at = snap(f, np.atleast_2d(at)); n = slope(f, at)[1][0]; v = np.asarray(up, float) - n * (np.asarray(up, float) @ n); v /= np.linalg.norm(v); u = np.cross(v, n)
    return cord(at + shape[:, :1] * u + shape[:, 1:] * v, r, True, f, lift, 6, step=max(r * 2, .008))
def stitch(f, path, closed=False, dash=.014, gap=.010, w=.0026, out=.0036):
    """ตะเข็บด้ายเดินเส้น เม็ดละ 6 สามเหลี่ยม"""
    p = snap(f, resample(path, dash + gap, closed), 4); t = tangents(p, closed); n = slope(f, p)[1]; b = np.cross(t, n); L = dash / 2
    v = np.stack([p - t * L - b * w - n * .003, p + t * L - b * w - n * .003, p + t * L + b * w - n * .003, p - t * L + b * w - n * .003, p - t * L * .6 + n * out, p + t * L * .6 + n * out], 1)
    one = np.array([(0, 1, 5), (0, 5, 4), (2, 3, 4), (2, 4, 5), (3, 0, 4), (1, 2, 5)]); q = (one[None] + np.arange(len(p))[:, None, None] * 6).reshape(-1, 3)
    return _finish(v.reshape(-1, 3), q, np.repeat(n, 6, 0) + (v - p[:, None]).reshape(-1, 3) * 60)
def teeth(f, path, r=.0055, gap=.013): return stitch(f, path, dash=gap * .55, gap=gap * .45, w=r, out=.005)

# ---------- คอเสื้อ ----------
def _collar(P, N, closed):
    if closed: return grid(P, N, around=True, across=True)
    pair = lambda row: (row + row[(-np.arange(len(row))) % len(row)]) / 2  # ประกบหน้ากับหลังที่ปลายปก ไม่ให้เห็นรูกลวง
    a, z = pair(P[0]) + (P[0] - P[1]) * .15, pair(P[-1]) + (P[-1] - P[-2]) * .15
    return grid(np.concatenate([a[None], P, z[None]]), np.concatenate([N[:1], N, N[-1:]]), across=True)
def _edge_frame(f, line, closed):
    n = slope(f, line)[1]; away = (line - np.array(NECK)) * [1, 0, 1]; away /= _len(away)[:, None]; b = np.cross(tangents(line, closed), n); b *= np.sign((b * (away - [0, .8, 0])).sum(1))[:, None]  # ลงบ่าเสมอ หลังคอชันจนดูแนวราบอย่างเดียวแล้วพลิกขึ้น ปกจึงเคยแยกเป็นสองซีก
    for _ in range(5):  # เกลี่ยทิศลงบ่าให้ต่อเนื่อง ขอบปกตรงมุมคอจึงไม่เป็นลอน
        c = np.roll(b, 1, 0), np.roll(b, -1, 0)
        if not closed: c[0][0], c[1][-1] = b[0], b[-1]
        b = (b * 2 + c[0] + c[1]) / 4
    return n, away, b / _len(b)[:, None]
def stand_collar(f, line, h, thick=.012, lean=.1, closed=True, ribs=None, sit=.004):
    """คอตั้ง/คอกลมริบ: ยืนบนขอบคอ line สูง h"""
    n, away, b = _edge_frame(f, line, closed); h = np.broadcast_to(h, len(line))[:, None]; up = np.array([0, 1., 0]); th = thick * (1 if ribs is None else 1 + ribs[1] * np.cos(np.arange(len(line)) / len(line) * 2 * np.pi * ribs[0])[:, None])
    foot = line + b * sit; top = line + up * h - away * h * lean
    rows = [foot - n * .012 - b * thick * 1.1, top - away * thick * .5, top + up * thick * .42, top + away * th * .5, (foot + top) / 2 + away * th * .9, foot + b * th * .7 + n * .002, foot + b * th * .7 - n * .010]
    P = np.stack(rows, 1); return _collar(P, P - P.mean(1, keepdims=True), closed)
def _walk(f, p, away, dist, steps=4):
    """เดินบนผิวผ้าลงบ่าเป็นระยะ dist · ก้าวเดียวตรง ๆ แล้วดึงลงผิวจะไปเกาะข้างคอ ปกหลังคอจึงแหว่ง"""
    for _ in range(steps):
        n = slope(f, p)[1]; go = away - [0, .8, 0]; go = go - n * (go * n).sum(1, keepdims=True); p = snap(f, p + go / np.maximum(_len(go)[:, None], 1e-9) * dist / steps)
    return p
def fold_collar(f, line, stand, width, tip=None, thick=.010, closed=False):
    """ปกพับ: คอตั้งแล้วพับลงแนบบ่า · stand width รายจุดตามเส้นคอ · tip = เลื่อนปลายปก"""
    n, away, b = _edge_frame(f, line, closed); up = np.array([0, 1., 0]); stand, width = (np.broadcast_to(x, len(line))[:, None] for x in (stand, width)); tip = 0 if tip is None else tip
    top = line + up * stand - away * stand * .12; half_ = _walk(f, line, away, width * .5); mid = snap(f, half_ + tip * .45); end = snap(f, _walk(f, half_, away, width * .5) + tip); nm, ne = slope(f, mid)[1], slope(f, end)[1]
    rows = [line - n * .012 - b * .004, top - away * thick * .6, top + up * thick * .55, top + away * thick * .9, mid + nm * (thick + .004) + up * stand * .30, end + ne * (thick + .003) - b * .003, end + ne * thick * .5 + b * .002, end + ne * .0005 - b * .003, mid + nm * .001, line + b * .010 - n * .004]
    P = np.stack(rows, 1); return _collar(P, P - P.mean(1, keepdims=True) + n[:, None] * .004, closed)

# ---------- แบบตัด ----------
def torso_legs(sex): return union(H.torso(sex), mirror(H.leg(sex)), k=.075)
def creases(sex, deep=.0022):
    """รอยย่นนุ่ม ๆ ที่ศอกและปลายแขน ผ้าจึงไม่ดูเป็นท่อพลาสติก"""
    def f(p):
        q = np.abs(p) * [1, 0, 0] + p * [0, 1, 1]; a = (q - SHOULDER) @ D; k = ease(.20, .30, a) * ease(0, .05, H.near_arm(sex, q))
        return deep * k * np.sin(a * 92 + 1.4 * np.sin(8 * q[:, 2]) + 1)
    return f
def top(sex, r=.024, sleeve_t=None, hem=.52, neck=(.118, .100, .150), drop=.012, open_w=None, holes=(), blouse=0., arm_r=None):
    """เสื้อที่คิดความหนาของต้นขาด้วย ชายเสื้อจึงลอยพ้นกางเกงเสมอ · blouse = ผ้าพองเหนือขอบเอว · arm_r = ความหลวมแขน"""
    base = union(torso_legs(sex), mirror(H.arm(sex)), k=.06); crease = creases(sex)
    def fat(p):
        q = np.abs(p) * [1, 0, 0] + p * [0, 1, 1]; e = loose(r, drop)(p) + blouse * np.exp(-((p[:, 1] - hem_y - .075) / .045) ** 2) * ease(.44, .36, q[:, 0])
        if arm_r is not None: e = e + (arm_r - r) * ease(.02, .16, (q - SHOULDER) @ D) * ease(-.02, .05, H.near_arm(sex, q))
        return e + (crease(p) if sleeve_t is None or sleeve_t > .3 else 0)
    hem_y = hem if np.isscalar(hem) else .52; low = above(hem) if np.isscalar(hem) else (lambda p: hem(p) - p[:, 1]); hs = [ball(NECK, neck), *holes]
    if open_w: hs.append(lambda p: np.maximum(np.abs(p[:, 0]) - open_w(p[:, 1]), .01 - p[:, 2]))
    g = cloth(base, fat, low, sleeve(sex, ARM_LEN - .015 if sleeve_t is None else sleeve_t), below(1.24), holes=hs); g.hole = ball(NECK, neck); return g
def bib(tee, wide=.150):
    """เสื้อตัวในที่เหลือเฉพาะแผ่นหน้า: แขนกับรักแร้ของมันแทงทะลุแจ็กเก็ตตอนต่อย ทั้งที่ไม่มีใครเห็น"""
    g = cut(tee, lambda p: np.abs(p[:, 0]) - wide); g.outer, g.hole = tee.outer, tee.hole; g.solid = cut(tee.solid, lambda p: np.abs(p[:, 0]) - wide + INSET); return g
def trousers(sex, r=.020, waist=.64, end=-.09, flare=0., folds=.004, wall=.030):
    """กางเกงที่ผ่าเป้าก่อนแล้วค่อยกลวงข้างใน ผิวด้านในขาจึงครบ · ของเดิมกลวงก่อนผ่า เป้าจึงโหว่ทุกครั้งที่ยกขา"""
    base = torso_legs(sex); split = lambda p: smin2(.0045 - np.abs(p[:, 0]), .392 - p[:, 1], .02)
    def fat(p):
        y = p[:, 1]; a = np.arctan2(p[:, 2], np.abs(p[:, 0]) - .16)
        return r + flare * ease(.40, end, y) + folds * ease(end + .20, end + .05, y) * np.sin((y - end) * 105 + 1.3 * np.sin(a * 2)) + folds * .6 * np.exp(-((y - KNEE_Y) / .05) ** 2) * np.sin(y * 120 + a)
    outer = cut(grow(base, fat), split, k=.012); f = cut(lambda p: (lambda d: smax2(d, -d - wall, .006))(outer(p)), below(waist), above(end), k=.010)
    f.solid = cut(outer, below(waist - INSET), above(end + (.10 if flare > .015 else INSET))); f.outer = outer; return f  # ขาสั้นทรงกว้างมองลอดเข้าไปได้ ต้องเหลือผิวขาไว้ลึกกว่าปกติ
KNEE_Y = H.KNEE[1]
def gusset(w, sex, slot, r=.020, low=.386, high=.530, share=.78, wide=.30):
    """ผ้ารองเป้าซ่อนใต้กางเกง: ตอนยกขาสองข้างคนละทาง ผ้ากลางเป้าจะพลิกกลับหลัง ชิ้นนี้หมุนแค่บางส่วนจึงบังช่องนั้นพอดี"""
    def weigh(p):
        g = np.zeros((len(p), len(H.BONES))); s = ease(-.055, .055, p[:, 0]); g[:, H.IDX['hips']] = 1 - share; g[:, H.IDX['hiphalfl']] = share * s; g[:, H.IDX['hiphalfr']] = share * (1 - s); return g
    w.add(cut(grow(torso_legs(sex), r - .004), lambda p: np.abs(p[:, 0]) - wide, above(low), below(high), k=.030), slot, 700, (-.36, .34, -.24), (.36, .54, .24), .011, weigh=weigh)
def on_trunk(sex, share=.75):
    """น้ำหนักกระดูกของเสื้อกล้าม: ลดแรงดึงจากแขน วงแขนจึงไม่กระดกเป็นเขาตอนชูมือ"""
    def f(p): q = p.copy(); q[:, 0] = np.clip(q[:, 0], -.15, .15); return H.weights(p, sex) * (1 - share) + H.weights(q, sex) * share
    return f
def tidy_arms(sex, r):
    """ผิวแขนเสื้ออย่างเดียว ใช้วางขอบแขน จึงไม่ลากไปติดข้างลำตัว"""
    return grow(H.arm(sex), r)

# ---------- ลายพิมพ์ ----------
GLYPH = {'0': [('o', .5, 1.)], '1': [[(-.42, .55), (.06, 1), (.06, -1)]], '7': [[(-.86, 1), (.84, 1)], [(.56, .92), (-.22, -1)]],
         '8': [('o', .44, .46, .54), ('o', .52, .52, -.48)], '3': [[(-.5, .82), (0, 1.02), (.46, .60), (.05, .08)], [(.05, .08), (.55, -.45), (.02, -1.02), (-.52, -.78)]]}
def digits(f, text, x, y, h, hw, out, side=1, gap=.35):
    """ตัวเลขเย็บบนเสื้อ · h = ครึ่งสูง · side -1 = ด้านหลัง (กลับซ้ายขวาให้อ่านถูก)"""
    made = []; wide = h * .62; pitch = wide * (2 * .55 + gap) * 1.0
    for i, ch in enumerate(text):
        cx = x + (i - (len(text) - 1) / 2) * pitch * 1.25
        for s in GLYPH[ch]:
            if s[0] == 'o': o = oval(s[1], s[2], 28); q, closed = o + [0, s[3] if len(s) > 3 else 0], True
            else: q, closed = np.asarray(s, float), False
            q = q if closed or len(q) == 2 or ch in '17' else curve(np.c_[q, 0 * q[:, 0]])[:, :2]
            for seg in ([q] if closed or ch not in '17' else [q[k:k + 2] for k in range(len(q) - 1)]):
                seg = seg if len(seg) > 2 else np.linspace(seg[0], seg[1], 12); made.append(tape(f, face(f, (cx + seg[:, 0] * wide) * side, y + seg[:, 1] * h, side), hw, out, closed=closed, step=.018))
    return join(*made)
