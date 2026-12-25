"""งานเย็บของชุดปาร์ตี้: ขอบ ปก กระเป๋า โบ กระโปรง และขนฟู สร้างเป็นตาข่ายเป็นแถวตรง ๆ แทนการแปลงจากสูตรระยะ
ชิ้นบางที่แปลงจากสูตรแล้วลดสามเหลี่ยม ขอบจะแตกเป็นฟันเลื่อย ส่วนแบบแถวขอบเรียบเสมอและใช้สามเหลี่ยมน้อยกว่า"""
import base64, os
import numpy as np
import human as H
from human import D, SHOULDER, UPPER, FORE, at_arm
from sdf import *
from sdf import _len
from pack import read, shade
from parts import *
from cut_kit import WAIST, on, tone

X, Y, Z = np.eye(3)
E = np.cross(D, Z)              # แกนตั้งฉากกับแขนในระนาบหน้าตัว
unit = lambda v: v / np.maximum(_len(v)[..., None], 1e-12)

# ---------- หาผิวผ้า ----------
def ray(f, o, d, reach=.62, step=.0065):
    """ยิงจาก o ไปทาง d หาจุดแรกที่ข้ามผิว (จากในออกนอกหรือนอกเข้าในก็ได้)"""
    d = np.asarray(d, float); o = np.broadcast_to(np.asarray(o, float), d.shape) if d.ndim > 1 else np.asarray(o, float)
    d = unit(np.broadcast_to(d, o.shape)); ts = np.arange(0, reach, step); n = len(o)
    v = f((o[:, None] + ts[None, :, None] * d[:, None]).reshape(-1, 3)).reshape(n, -1)
    flip = (v < 0) != (v[:, :1] < 0); i = np.where(flip.any(1), flip.argmax(1), len(ts) - 1)
    a, b, inside = ts[np.maximum(i - 1, 0)], ts[i], v[:, 0] < 0
    for _ in range(12):
        m = (a + b) / 2; same = (f(o + m[:, None] * d) < 0) == inside; a, b = np.where(same, m, a), np.where(same, b, m)
    return o + a[:, None] * d
def drape(f, xy, side=1):
    """จุด (x, y) บนผ้าด้านหน้า (side=1) หรือด้านหลัง (side=-1)"""
    xy = np.asarray(xy, float); return ray(f, np.c_[xy, np.full(len(xy), .62 * side)], [0, 0, -side])
def ontop(f, xz, y=None):
    """จุด (x, z) บนหลังรองเท้า"""
    xz = np.asarray(xz, float); return ray(f, np.c_[xz[:, 0], np.full(len(xz), H.FLOOR + .30 if y is None else y), xz[:, 1]], [0, -1, 0], .40, .004)
def circle(f, c, a, b, n=48, start=0., stop=2 * np.pi):
    """เส้นรอบผ้ารอบจุด c ในระนาบ a, b"""
    full = abs(stop - start - 2 * np.pi) < 1e-6; t = np.linspace(start, stop, n, endpoint=not full)
    return ray(f, np.broadcast_to(np.asarray(c, float), (n, 3)), np.cos(t)[:, None] * a + np.sin(t)[:, None] * b)
def round_body(f, y, n=60, cz=0., **k): return circle(f, (0, y, cz), Z, X, n, **k)      # 0 = หน้า 90 องศา = ซ้ายของตัว
def round_leg(f, sex, y, n=34, **k): return circle(f, leg_at(sex, y), Z, X, n, **k)
def round_arm(f, t, n=30):
    p = circle(f, at_arm(t), E, Z, n) - at_arm(t); r = _len(p); return at_arm(t) + unit(p) * np.minimum(r, np.median(r) * 1.12)[:, None]  # ใต้วงแขนไม่ให้เส้นพุ่งไปหาลำตัว
def smooth_line(pts, n, closed=False):
    """เส้นโค้งผ่านจุดคุม แบ่งช่วงเท่ากันตามความยาว"""
    p = np.asarray(pts, float); p = np.vstack([p, p[:1]]) if closed else p
    k = np.r_[p[-2:-1], p, p[1:2]] if closed else np.r_[2 * p[:1] - p[1:2], p, 2 * p[-1:] - p[-2:-1]]; out = []
    for i in range(1, len(k) - 2):
        t = np.linspace(0, 1, 16, endpoint=False)[:, None]; a, b, c, d = k[i - 1:i + 3]
        out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3))
    return even(np.vstack([*out, p[-1:]]), n, closed)
def even(p, n, closed=False):
    s = np.r_[0, np.cumsum(_len(np.diff(p, axis=0)))]; at = np.linspace(0, s[-1], n, endpoint=not closed)
    return np.stack([np.interp(at, s, p[:, i]) for i in range(p.shape[1])], 1)
def out_of(f, p, clear):
    """ดันจุดให้พ้นผ้า f อย่างน้อย clear"""
    for _ in range(4): p = p + gradient(f, p) * np.maximum(clear - f(p), 0)[:, None]
    return p

# ---------- ตาข่าย ----------
def _grid(s, t, wrap_s=False, wrap_t=False, base=0):
    i, j = np.meshgrid(np.arange(s if wrap_s else s - 1), np.arange(t if wrap_t else t - 1), indexing='ij'); i, j = i.ravel(), j.ravel()
    a, b, c, d = i * t + j, (i + 1) % s * t + j, (i + 1) % s * t + (j + 1) % t, i * t + (j + 1) % t
    return np.r_[np.c_[a, b, c], np.c_[a, c, d]] + base
def _solid(v, t):
    """หันหน้าออกนอกเสมอ ดูจากปริมาตร"""
    c = v - v.mean(0); return v, (t if np.einsum('ij,ij->', c[t[:, 0]], np.cross(c[t[:, 1]], c[t[:, 2]])) > 0 else t[:, ::-1])
def join(*geos):
    base = np.cumsum([0] + [len(v) for v, _ in geos]); return np.vstack([v for v, _ in geos]), np.vstack([t + b for (_, t), b in zip(geos, base)])
def pair(*geos):
    """ทำข้างซ้ายข้างเดียว ได้สองข้าง"""
    v, t = join(*geos); return join((v, t), (v * [-1, 1, 1], t[:, ::-1]))
def flip(geo): return geo[0] * [-1, 1, 1], geo[1][:, ::-1]
def turn_back(geo): return geo[0] * [-1, 1, -1], geo[1]

def strip(path, up, half, out, inn=None, closed=False, lump=0., seed=3):
    """แถบหน้าตัดสี่เหลี่ยมมนเดินตามเส้น: ขอบผ้า เข็มขัด สาบ เชือก · up = ทิศพ้นผ้า · half, out เปลี่ยนตามเส้นได้
    inn = จมลงใต้เส้นเท่าไร · lump = ปุยเหมือนขน"""
    p = np.asarray(path, float); n = len(p); up = np.broadcast_to(np.asarray(up, float), p.shape)
    tan = unit(np.roll(p, -1, 0) - np.roll(p, 1, 0)) if closed else unit(np.gradient(p, axis=0))
    side = unit(np.cross(up, tan)); up = np.cross(tan, side)
    half, out = np.broadcast_to(half, n).astype(float), np.broadcast_to(out, n).astype(float); inn = out if inn is None else np.broadcast_to(inn, n).astype(float)
    if lump:
        a = np.linspace(0, 2 * np.pi, 9, endpoint=False); ring = p[:, None] + (np.cos(a)[None, :, None] * half[:, None, None] * side[:, None] + np.sin(a)[None, :, None] * out[:, None, None] * up[:, None])
        rnd = np.random.RandomState(seed).uniform(-1, 1, (n, 9)); rnd = rnd + .5 * np.roll(rnd, 1, 0) * np.where(np.arange(n) % 2, 1, -1)[:, None]
        ring += (ring - p[:, None]) * (rnd * lump)[..., None]
    else:
        r = np.minimum(np.minimum(half, (out + inn) / 2) * .85, .008); mid = (out - inn) / 2; tall = (out + inn) / 2; k = [0, .5, 1]
        # มุมบนที่มองเห็นมนกว่า มุมล่างที่จมในผ้าใช้จุดเดียว
        if min(out.max(), half.max()) < .0036: k = [.5]
        elif out.max() < .0056: k = [.1, .9]
        a = np.r_[np.array(k) * np.pi / 2, (1 + np.array(k)) * np.pi / 2, 2.5 * np.pi / 2, 3.5 * np.pi / 2]; m = len(k); sx, sy = np.r_[[1] * m, [-1] * m, -1, 1], np.r_[[1] * 2 * m, -1, -1]
        s = sx * (half[:, None] - r[:, None]) + r[:, None] * np.cos(a); u = mid[:, None] + sy * (tall[:, None] - r[:, None]) + r[:, None] * np.sin(a)
        ring = p[:, None] + s[..., None] * side[:, None] + u[..., None] * up[:, None]
    m = ring.shape[1]
    if closed: return _solid(ring.reshape(-1, 3), _grid(n, m, True, True))
    # ปลายสองข้างมน: วงเล็กลงแล้วปิดด้วยจุดกลาง
    e = np.minimum(half, (out + inn) / 2) * .5; c = ring.mean(1); first = c[:1, None] + (ring[:1] - c[:1, None]) * .62 - tan[0] * e[0]; last = c[-1:, None] + (ring[-1:] - c[-1:, None]) * .62 + tan[-1] * e[-1]
    ring = np.concatenate([first, ring, last]); v = np.vstack([ring.reshape(-1, 3), ring[0].mean(0), ring[-1].mean(0)]); a, k = len(v) - 2, np.arange(m); j = (k + 1) % m; z = (n + 1) * m
    return _solid(v, np.vstack([_grid(n + 2, m, False, True), np.c_[np.full(m, a), j, k], np.c_[np.full(m, a + 1), z + k, z + j]]))
def cord(path, r, closed=False, up=Z):
    """เชือกกลม"""
    p = np.asarray(path, float); r = np.broadcast_to(r, len(p)); tan = unit(np.gradient(p, axis=0)); ref = np.where((np.abs(tan @ np.asarray(up, float)) > .9)[:, None], X, up)
    return strip(p, np.cross(tan, np.cross(ref, tan)), r, r, None, closed, 1e-6)
def wrap(f, p, half, out=.007, inn=.02, closed=True, n=None, **k):
    """ขอบผ้าตามเส้น p บนผิว f"""
    p = even(p, n, closed) if n else p; return strip(p, gradient(f, p), half, out, inn, closed, **k)
def sheet(rows, thick=.008, ring=False, over=None, clear=.003, flipped=False):
    """ผ้าแผ่นสองหน้าขอบมน: rows = (แถว, หลัก, 3) · over = ผ้าข้างใต้ที่ต้องลอยพ้น"""
    p = np.asarray(rows, float); s, t = p.shape[:2]
    if over is not None: p = out_of(over, p.reshape(-1, 3), clear + thick / 2).reshape(s, t, 3)
    ds = (np.roll(p, -1, 0) - np.roll(p, 1, 0)) if ring else np.gradient(p, axis=0); dt = np.gradient(p, axis=1)
    n = unit(np.cross(ds, dt)) * (-1 if flipped else 1); q = thick / 2; r = thick * .34
    mid = p.copy(); mid[:, 0] -= unit(dt[:, 0]) * r; mid[:, -1] += unit(dt[:, -1]) * r
    if not ring: mid[0] -= unit(ds[0]) * r; mid[-1] += unit(ds[-1]) * r
    N = s * t; v = np.vstack([(p + n * q).reshape(-1, 3), (p - n * q).reshape(-1, 3), mid.reshape(-1, 3)]); top = _grid(s, t, ring); idx = np.arange(N).reshape(s, t); faces = [top, top[:, ::-1] + N]
    if ring: loops = [np.r_[idx[:, 0], idx[0, 0]], np.r_[idx[:, -1], idx[0, -1]][::-1]]
    else: loops = [np.concatenate([idx[:, 0], idx[-1, 1:], idx[:-1, -1][::-1], idx[0, :-1][::-1]])]
    for l in loops:
        a, b = l[:-1], l[1:]
        for lo, hi in ((0, 2 * N), (2 * N, N)): faces += [np.c_[a + lo, b + hi, b + lo], np.c_[a + lo, a + hi, b + hi]]
    t = np.vstack(faces); used = np.unique(t); new = np.full(len(v), -1); new[used] = np.arange(len(used)); v, t = v[used], new[t]
    top = np.cross(v[t[0, 1]] - v[t[0, 0]], v[t[0, 2]] - v[t[0, 0]]) @ n[0, 0]
    return v, (t if top > 0 else t[:, ::-1])
def between(a, b, t=5, sag=0., side=None):
    """แถวผ้าจากเส้น a ถึงเส้น b · sag = พองกลาง"""
    a, b = np.asarray(a, float), np.asarray(b, float); k = np.linspace(0, 1, t); k = np.unique(np.r_[k, .06, .94])[None, :, None]
    rows = a[:, None] * (1 - k) + b[:, None] * k
    return rows if side is None else rows + np.asarray(side, float).reshape(-1, 1, 3) * (np.sin(k * np.pi) * sag)

def patch(at, left, right, out=.008, r=.006, rows=2, cols=1, deep=.008):
    """ชิ้นปะนูนบนผ้า: at(uv) คืนจุดบนผ้า · left, right = ขอบสองข้างในพิกัดผ้า ไล่จากล่างขึ้นบน จำนวนจุดเท่ากัน"""
    left, right = np.asarray(left, float), np.asarray(right, float); k = np.linspace(0, 1, len(left))
    def stops(length, inner):
        e = np.minimum(np.array([0, .0004, .35 * r, r]) / max(length, 1e-6), .48); mid = np.linspace(e[-1], 1 - e[-1], inner + 2)[1:-1]
        return np.r_[e, mid, 1 - e[::-1]], np.r_[-deep / out, .45, .86, 1, np.ones(inner), 1, .86, .45, -deep / out]
    s, hs = stops(_len(np.diff((left + right) / 2, axis=0)).sum(), max(rows, len(left) * 2 - 3)); t, ht = stops(np.median(_len(right - left)[1:-1]) if len(left) > 2 else _len(right - left).mean(), cols)
    A, B = (np.stack([np.interp(s, k, c[:, i]) for i in range(2)], 1) for c in (left, right))
    uv = A[:, None] * (1 - t[None, :, None]) + B[:, None] * t[None, :, None]; p, n = at(uv.reshape(-1, 2)); h = np.minimum(hs[:, None], ht[None]).ravel() * out
    v = p + n * h[:, None]; g = _grid(len(s), len(t)); a = np.cross(v[g[:, 1]] - v[g[:, 0]], v[g[:, 2]] - v[g[:, 0]])
    return v, (g if (a * n[g[:, 0]]).sum() > 0 else g[:, ::-1])
def face(f, side=1):
    """พิกัดผ้าด้านหน้าหรือหลังสำหรับ patch"""
    def at(uv): p = drape(f, uv, side); return p, gradient(f, p)
    return at
def arm_face(f, mid):
    """พิกัดบนแขน: (ระยะจากไหล่, ระยะอ้อมแขนจากมุม mid)"""
    def at(uv):
        a = mid + uv[:, 1] / .075; c = SHOULDER + uv[:, :1] * D; p = ray(f, c, np.cos(a)[:, None] * E + np.sin(a)[:, None] * Z, .3); return p, gradient(f, p)
    return at
def leg_face(f, sex, mid):
    """พิกัดบนขา: (ระยะอ้อมขาจากมุม mid, ความสูง) · 0 = หน้า 90 องศา = ข้างนอก"""
    def at(uv):
        a = mid + uv[:, 0] / .10; c = np.array([leg_at(sex, y) for y in uv[:, 1]]); p = ray(f, c, np.cos(a)[:, None] * Z + np.sin(a)[:, None] * X, .3); return p, gradient(f, p)
    return at
def quad(x0, x1, y0, y1): return [(x0, y0), (x0, y1)], [(x1, y0), (x1, y1)]

def lathe(profile, c, axis, n=12):
    """ของกลึง: profile = (รัศมี, สูง) จากกลางหน้าออกไปหลัง"""
    axis = np.asarray(axis, float) / np.linalg.norm(axis); a = np.cross(axis, X if abs(axis @ X) < .8 else Y); a /= np.linalg.norm(a); b = np.cross(axis, a); t = np.linspace(0, 2 * np.pi, n, endpoint=False)
    pr = np.asarray(profile, float); ring = np.cos(t)[:, None] * a + np.sin(t)[:, None] * b; v = np.asarray(c) + pr[:, None, :1] * ring + pr[:, None, 1:] * axis
    return _solid(v.reshape(-1, 3), _grid(len(pr), n, False, True))
def button(c, axis, r=.012, n=None):
    """กระดุมมีขอบ"""
    n = n or (12 if r > .011 else 9)
    return lathe([(1e-5, .32 * r), (.52 * r, .32 * r), (.68 * r, .56 * r), (.90 * r, .50 * r), (r, .20 * r), (r * .96, -.5 * r)], c, axis, n)
def bead(c, r, n=9, m=6):
    r = np.broadcast_to(np.asarray(r, float), 3); th = np.linspace(.02, np.pi - .02, m); ph = np.linspace(0, 2 * np.pi, n, endpoint=False)
    return _solid((np.asarray(c, float) + np.stack([np.outer(np.sin(th), np.cos(ph)), np.repeat(np.cos(th)[:, None], n, 1), np.outer(np.sin(th), np.sin(ph))], -1).reshape(-1, 3) * r), _grid(m, n, False, True))
def beads(pts, r, n=9, m=6): return join(*[bead(p, r, n, m) for p in pts])
def bow(c, w=.09, h=.040, out=Z, up=Y, knot=.018, tilt=.0, small=False, fold=False):
    """โบผ้าจริง: ห่วงผ้าสองข้างเห็นรูห่วง กับปมกลางมีรอยรัด"""
    c, out, up = (np.asarray(v, float) for v in (c, out, up)); side = np.cross(up, out)
    if fold: return join(*[strip(c + out * (.0225 + .30 * w * np.sin(np.linspace(.35, 1.3, 6)))[:, None] + s * side * (w * np.linspace(.14, .62, 6))[:, None] + up * (h * q * np.linspace(.5, 1.3, 6))[:, None] - up * (tilt * w * np.linspace(.14, .62, 6) ** 1.5)[:, None], out, np.linspace(.0034, .0014, 6), .0036) for s in (1, -1) for q in (-.45, .0, .42)])
    a = np.linspace(0, 2 * np.pi, 11 if small else 17)[1:-1]; geos = []
    for s in (1, -1):
        reach = (1 - np.cos(a)) / 2; fat = np.sin(a) * .30 * w
        path = c + s * side * (w * reach ** .8)[:, None] + out * (fat + .010)[:, None] - up * (tilt * w * reach ** 1.5)[:, None]
        nrm = out * np.sin(a)[:, None] - s * side * np.cos(a)[:, None]; nrm = nrm + out * .001
        geos.append(strip(path, nrm, .30 * h + .72 * h * np.sin(reach * np.pi / 2) ** .8, .0042))
    p = c + up[None] * np.linspace(-knot, knot, 7)[:, None] * .95 + out[None] * (.004 + .017 * np.cos(np.linspace(-1.35, 1.35, 7)))[:, None]
    geos.append(strip(p, out, [knot * .80, knot * .72, knot * .66, knot * .64, knot * .66, knot * .72, knot * .80], .007)); return join(*geos)
def tail(path, w0, w1, up=Z, thick=.0042, notch=True):
    """ปลายริบบิ้นห้อย ปลายตัดเฉียงเป็นหางปลา"""
    p = smooth_line(path, 9); s = np.linspace(0, 1, 9); half = w0 + (w1 - w0) * s ** .7; tan = unit(np.gradient(p, axis=0)); side = unit(np.cross(np.broadcast_to(np.asarray(up, float), p.shape), tan)); t = np.linspace(-1, 1, 5)
    rows = p[:, None] + side[:, None] * (half[:, None] * t)[..., None]
    if notch: rows[-1] += tan[-1] * ((np.abs(t) - .5) * w1 * 1.1)[:, None]
    return sheet(rows, thick)
def star(f_at, c, r, spin=0., points=5, inner=.45, out=.0035):
    """ดาวหรือดอกไม้แบน แปะตามผิวผ้า"""
    a = np.arange(points * 2) * np.pi / points + spin; rad = np.where(np.arange(points * 2) % 2, inner * r, r); ring = np.stack([np.cos(a), np.sin(a)], 1) * rad[:, None]
    uv = np.vstack([[0, 0], ring * .86, ring, ring * 1.0]) + c; p, n = f_at(uv); m = points * 2; h = np.r_[out, np.full(m, out), np.full(m, out * .4), np.full(m, -.006)]
    k = np.arange(m); j = (k + 1) % m; t = [np.c_[np.zeros(m, int), k + 1, j + 1]]
    for q in (0, 1): a0, b0 = 1 + q * m, 1 + (q + 1) * m; t += [np.c_[a0 + k, b0 + k, b0 + j], np.c_[a0 + k, b0 + j, a0 + j]]
    v = p + n * h[:, None]; t = np.vstack(t); a = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]); return v, (t if (a * n[t[:, 0]]).sum() > 0 else t[:, ::-1])
def tangent_at(f, c):
    """พิกัดแบนรอบจุด c บนผิว f (แกนแรกไปซ้ายของตัว แกนสองขึ้น)"""
    n = gradient(f, c[None])[0]; u = np.cross(Y if abs(n[1]) < .9 else Z, n); u /= np.linalg.norm(u); w = np.cross(n, u)
    def at(uv): p = ray(f, c + uv[:, :1] * u + uv[:, 1:] * w + n * .03, -n, .09, .003); return p, gradient(f, p)
    return at
def scatter(f, keep, gap, lo, hi, seed=5, tries=9000):
    """จุดกระจายสม่ำเสมอบนผิว f ห่างกันอย่างน้อย gap"""
    rnd = np.random.RandomState(seed); p = rnd.uniform(lo, hi, (tries, 3)); p = p[np.abs(f(p)) < .05]
    for _ in range(5): p = p - gradient(f, p) * f(p)[:, None]
    p = p[(np.abs(f(p)) < .002) & keep(p)]; out = []
    for q in p:
        if all(((q - o) ** 2).sum() > gap * gap for o in out): out.append(q)
    return np.array(out)

# ---------- ตัวเก็บชุด ----------
def normals(v, t):
    n = np.zeros_like(v); c = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    for i in range(3): np.add.at(n, t[:, i], c)
    return unit(n)
class Tailor(Wear):
    """Wear ที่รับตาข่ายสำเร็จได้ด้วย · hidden = ผิวร่างที่ผ้าแบบตาข่ายคลุมไว้"""
    def __init__(self, name, sex, *tones): super().__init__('outfit', name, sex, list(tones)); self.hidden = []; self.shadows = []
    def sew(self, slot, *geos, weigh=None, name='cloth'):
        self.pieces.append(dict(geo=join(*geos), slot=slot, weigh=weigh, name=name, rigid=None, soft=1.0)); return self
    def _weights(self, q, v):
        if q['weigh']: return q['weigh'](v)
        if not q['rigid']: return H.weights(v, self.sex, q['soft'])
        w = np.zeros((len(v), len(H.BONES))); b = q['rigid']
        if b in H.IDX: w[:, H.IDX[b]] = 1
        else: w[v[:, 0] >= 0, H.IDX[b + 'l']] = 1; w[v[:, 0] < 0, H.IDX[b + 'r']] = 1
        return w
    def save(self, out, body=None, **extra):
        self.pack.meta.update(extra); count = {}; cloths = [q for q in self.pieces if 'f' in q]
        solids = [q['f'] for q in cloths] + self.shadows + [body or H.body(self.sex)]; covers = [q['f'].solid for q in cloths if hasattr(q['f'], 'solid')] + self.hidden
        v, t, a, b = read(os.path.join(os.path.dirname(out), f'body-{self.sex}.bin'), 'body'); under = np.zeros(len(v), bool)
        for f in covers: under |= f(v) < -.0065
        self.pack.meta['cover'] = base64.b64encode(np.packbits(under[t[a:b]].all(1), bitorder='little').tobytes()).decode(); merged = {}
        for q in self.pieces:
            if 'geo' in q: v, t = q['geo']; n = normals(v, t)
            else: v, t, n = mesh(q['f'], q['lo'], q['hi'], q['h'], q['tris'], q['sym'])
            w = self._weights(q, v); ao = np.ones(len(v))
            for f in solids: ao = np.minimum(ao, shade(f, v, n))
            if 'geo' in q: ao = np.maximum(ao, .34)  # โคนที่จมในผ้าต้องไม่ดำ ไม่งั้นขอบเป็นเส้นสกปรก
            count.setdefault(q['slot'], []).append(len(t)); merged.setdefault(q['name'], []).append((v, t, n, w, q['slot'], ao))
        for name, ps in merged.items():
            base = np.cumsum([0] + [len(x[0]) for x in ps]); cat = lambda i: np.concatenate([x[i] for x in ps])
            self.pack.add(name, cat(0), np.concatenate([x[1] + b for x, b in zip(ps, base)]), cat(2), cat(3), np.concatenate([np.full(len(x[0]), x[4]) for x in ps]), cat(5))
        if os.environ.get('PARTY_COUNT'): print('BUILT นับ', self.pack.meta['name'], {k: v for k, v in count.items()})
        return self.pack.save(out)

# ---------- เสื้อ กางเกง ปก และรองเท้าที่ชุดปาร์ตี้ใช้ร่วมกัน ----------
def crumple(p, amp):
    """รอยย่นตรงข้อศอก"""
    q = np.abs(p) * [1, 0, 0] + p * [0, 1, 1]; s = q - SHOULDER; a = s @ D; near = np.exp(-((a - UPPER) / .055) ** 2) * (_len(s - a[:, None] * D) < .15)
    return amp * near * np.sin(a * 165 + 9 * s[:, 2])
def blouse(sex, r=.018, sleeve_t=None, hem=.56, neck=(.118, .100, .150), drop=.012, open_w=None, holes=(), fold=.0035, extra=None):
    """เหมือน shirt แต่มีรอยย่นข้อศอก และเพิ่มความหลวมเองได้ (extra)"""
    base = shirt_base(sex); hs = [ball(NECK, neck), *holes]; ease_ = loose(r, drop)
    if open_w: hs.append(lambda p: np.maximum(np.abs(p[:, 0]) - open_w(p[:, 1]), .01 - p[:, 2]))
    fat = lambda p: ease_(p) + crumple(p, fold) + (extra(p) if extra else 0)
    return cloth(base, fat, above(hem), sleeve(sex, ARM_LEN - .015 if sleeve_t is None else sleeve_t), below(1.24), holes=hs)
def slacks(sex, r=.016, waist=.665, end=-.02, flare=0., crease=0., fold=.003, extra=None):
    """กางเกง: crease = กลีบรีดหน้าหลัง · fold = รอยย่นหลังเข่าและข้อเท้า"""
    line_ = np.array(H.leg_line(sex))[::-1]; split = lambda p: smin2(.0045 - np.abs(p[:, 0]), .392 - p[:, 1], .02)
    def fat(p):
        y = p[:, 1]; cx, cz = np.interp(y, line_[:, 1], line_[:, 0]), np.interp(y, line_[:, 1], line_[:, 2]); a = np.arctan2(np.abs(p[:, 0]) - cx, np.abs(p[:, 2] - cz) + 1e-6)
        low = ease(.50, .38, y); wave = np.exp(-((y - H.KNEE[1]) / .05) ** 2) * np.sin(y * 150) + np.exp(-((y - end - .05) / .04) ** 2) * np.sin(y * 170 + 3 * a)
        return r + flare * ease(.40, end, y) + crease * low * np.exp(-(a / .16) ** 2) + fold * low * wave + (extra(p) if extra else 0)
    return cloth(pants_base(sex), fat, below(waist), above(end), also=(split,))
def around(front_row, n):
    """แถวจากหน้าซ้าย อ้อมหลังคอ ไปหน้าขวา · front_row(k) k 0 = หน้า 1 = กลางหลัง"""
    left = np.array([front_row(k) for k in np.linspace(0, 1, n)]); return np.concatenate([left, (left * [-1, 1, 1])[:-1][::-1]])
def neckline(k, a0, w, y, rise=0., dip=.034):
    a = a0 + k * (np.pi - a0); return np.array([np.sin(a) * w, y - dip * np.cos(a) + rise, np.cos(a) * w * 1.02 - .006])
def fold_collar(g, sex, w, y, a0, leaf, stand=.030, thick=.0075, n=13, clear=.004, dip=.034, lift=False):
    """ปกพับจริง: ขึ้นจากคอเสื้อ พับ แล้วแผ่นปกแบะลงบนไหล่ · leaf = จุดขอบปกจากหน้าไปหลัง (ฝั่งซ้าย)"""
    k_ = 1 if sex == 'm' else .88; edge_ = smooth_line(np.array(leaf, float) * [k_, 1, 1], n)
    for _ in range(6): edge_ = edge_ - gradient(g.outer, edge_) * (g.outer(edge_) - clear - thick / 2)[:, None]
    edge_[-1, 0] = 0
    def row(k):
        i = k * (n - 1); e = np.array([np.interp(i, np.arange(n), edge_[:, j]) for j in range(3)]); f = neckline(k, a0, w * k_, y, dip=dip); o = np.array([e[0] - f[0], 0, e[2] - f[2]]); o = o / max(np.linalg.norm(o), 1e-6)
        b = neckline(k, a0, w * k_ + .004, y - stand, dip=dip); m = f * .5 + e * .5 + [0, .006, 0] + o * .004
        return smooth_line([b, f - [0, .004, 0], f + o * .006 + [0, .001, 0], m, e], 7)
    rows = around(row, n); m = 1 if lift else 2; keep = rows[:, :m].copy(); s, t = rows.shape[:2]  # lift = คอเปิดบนบ่า รอยพับต้องลอยเหนือผ้า
    rows = out_of(g.outer, rows.reshape(-1, 3), clear + thick / 2).reshape(s, t, 3); rows[:, :m] = keep
    return sheet(rows, thick)
def neck_band(sex, w, y0, y1, a0=0., thick=.010, lean=.0, dip=.034, n=15):
    """คอตั้งเป็นแถบเรียบ"""
    k_ = 1 if sex == 'm' else .88; return sheet(around(lambda k: np.linspace(neckline(k, a0, w * k_ + lean, y0, dip=dip), neckline(k, a0, w * k_, y1, dip=dip), 4), n), thick)
def open_hem(f, y, x0, n=60):
    """เส้นชายเสื้อที่เปิดหน้ากว้าง x0"""
    z = drape(f, [(x0, y)])[0, 2]; a = np.arctan2(x0, z); return round_body(f, y, n, start=a, stop=2 * np.pi - a)
def stitch(f, xy, side=1, r=.0024, n=10, half=None):
    """ตะเข็บนูนบาง ๆ บนผ้า"""
    p = drape(f, smooth_line(np.c_[np.asarray(xy, float), np.zeros(len(xy))], n)[:, :2], side); return strip(p, gradient(f, p), half or r * 1.3, r, .004)
def dots(f, xy, r, side=1, off=.001, n=None):
    p = drape(f, xy, side); a = gradient(f, p); return join(*[button(q + v * off, v, r, n) for q, v in zip(p, a)])
def eyelets(f, xy, r, side=1):
    """รูด้ายกลางกระดุม"""
    p = drape(f, xy, side); a = gradient(f, p); return join(*[bead(q + v * r * .36 + X * s * r * .24, r * .15, 6, 4) for q, v in zip(p, a) for s in (1, -1)])
def buckle(c, w, h, out=Z, up=Y, bar=.0065, thick=.006, prong=True):
    """หัวเข็มขัดกรอบสี่เหลี่ยมมน มีเดือย"""
    c, out, up = np.asarray(c, float), np.asarray(out, float), np.asarray(up, float); side = np.cross(up, out); a = np.linspace(0, 2 * np.pi, 24, endpoint=False); q = lambda v: np.sign(v) * np.abs(v) ** .45
    g = [strip(c + q(np.cos(a))[:, None] * side * w + q(np.sin(a))[:, None] * up * h, out, bar, thick, closed=True)]
    if prong: g.append(strip(c + side * np.linspace(-w, w * .95, 5)[:, None] + out * np.array([.004, .007, .008, .007, .005])[:, None], out, bar * .55, thick * .7))
    return join(*g)

def shoe_form(sex, r, top):
    foot = last(sex); shaft = union(foot, mirror(cut(H.leg(sex), below(top + .05))), k=.03)
    return foot, cloth(shaft, lambda p: r + .005 * ease(H.FLOOR + .10, H.FLOOR + .03, p[:, 1]), below(top), deep=-.010)
def sole_line(f, y, n=36): return circle(f, (.168, y, .03), Z, X, n)
def over_foot(f, z, a0=.0, a1=np.pi, n=15, y=.030, x=.168): return circle(f, (x, H.FLOOR + y, z), X, Y, n, start=a0, stop=a1)
LOW, HIGH = (-.40, H.FLOOR - .03, -.24), (.40, H.FLOOR + .10, .42)
def dress_shoe(w, sex, upper, sole, *, r=.015, top=None, heel=.040, lace=None, cap=None, trim=None, sole_h=.024, seams=True):
    """รองเท้าหนัง: พื้น ส้น ขอบเย็บรอบ ลิ้น เชือกผูกโบ และหัวรองเท้าสองสี"""
    s = 1 if sex == 'm' else .9; top = H.ANKLE[1] - .012 if top is None else top; foot, body = shoe_form(sex, r, top); f = body.outer
    w.add(body, upper, 2000, (-.36, H.FLOOR - .03, -.22), (.36, top + .04, .36), .0078)
    under = grow(foot, r + .011); arch = box((0, H.FLOOR, .012 * s), (.5, .010, .030 * s), .006)
    w.add(minus(union(cut(under, below(H.FLOOR + sole_h), above(H.FLOOR - .003), k=.006), cut(under, below(H.FLOOR + heel), above(H.FLOOR - .003), lambda p: p[:, 2] + .020 * s, k=.006)), arch, k=.006), sole, 800, LOW, HIGH, .0072)
    line_ = sole_line(f, H.FLOOR + sole_h + .003); w.sew(trim if trim is not None else sole, pair(wrap(f, line_, .0050, .010, .010)))
    c = np.array([.166, top - .004, -.018]); w.sew(trim if trim is not None else upper, pair(wrap(f, circle(f, c, Z, X, 26), .0055, .004, .014)))
    if cap is not None:
        z = .120 * s; w.add(cut(shell(f, -.010, .0045), lambda p: z - p[:, 2], above(H.FLOOR + sole_h), k=.003), cap, 700, LOW, (.40, H.FLOOR + .16, .42), .0072)
        w.sew(trim if trim is not None else upper, pair(wrap(f, over_foot(f, z), .0042, .0068, .006, closed=False)))
    elif seams: w.sew(upper, pair(wrap(f, over_foot(f, .128 * s, .20, np.pi - .20, 12), .0032, .0028, .006, closed=False)))
    if lace is not None:
        for i, z in enumerate((.056, .076, .096)):
            w.sew(lace, pair(wrap(f, over_foot(f, z * s, 1.06, np.pi - 1.06, 7), .0042, .0050, .004, closed=False)))
        for q in (1, -1): w.sew(upper, pair(wrap(f, smooth_line([over_foot(f, z * s, np.pi / 2 - q * .56, np.pi / 2 - q * .50, 2)[0] for z in (.040, .07, .108)], 6), .0070, .0032, .008, closed=False)))
        t = over_foot(f, .058 * s, np.pi / 2, np.pi / 2 + .1, 2)[0]; n = gradient(f, t[None])[0]; w.sew(lace, pair(bow(t + n * .004, .034, .012, n, unit(np.cross(n, X)[None])[0], .006, small=True)))
    return f

# ---------- กระโปรง คอเสื้อ และรอยพับ ----------
def flare_weights(p):
    """เหมือน skirt_weights แต่ช่วงเอวตามกระดูกสันหลังเหมือนเสื้อ เอวกับกระโปรงจึงไม่แยกกันตอนก้ม"""
    w = skirt_weights()(p); sp = ease(.53, .67, p[:, 1]); w[:, H.IDX['spine']] = w[:, H.IDX['hips']] * sp; w[:, H.IDX['hips']] *= 1 - sp; return w
def middle_weights(sex): return lambda p: H.weights(p * [0, 1, 1], sex)  # โบกลางหลังไม่ถูกแขนดึง
def skirt_rows(g, ys, n=60, push=0., open_=None, wave=None):
    """จุดบนกระโปรง (มุม, ระดับ) · open_ = ผ่าหน้ากว้างกี่เรเดียนที่ความสูงนั้น · wave(มุม, ความสูง) = จีบเพิ่ม"""
    cols = []
    for y in ys:
        k = {} if open_ is None else dict(start=open_(y), stop=2 * np.pi - open_(y)); a = np.linspace(k.get('start', 0), k.get('stop', 2 * np.pi), n, endpoint=open_ is not None); p = circle(g, (0, y, -.004), Z, X, n, **k)
        o = np.stack([np.sin(a), 0 * a, np.cos(a)], 1); cols.append(p + o * (push + (wave(a, y) if wave else 0))[..., None] if np.ndim(push + (wave(a, y) if wave else 0)) else p + o * push)
    return np.stack(cols, 1)
def neck_edge(f, hole, n=40, start=0.):
    """เส้นขอบคอเสื้อ: ที่ผิวผ้า f พบรูคอ hole"""
    a = np.linspace(start, 2 * np.pi - start, n, endpoint=start > 0); r = np.linspace(.04, .24, 60); A_, R = np.meshgrid(a, r, indexing='ij')
    p = ray(f, np.stack([np.sin(A_) * R, np.full_like(R, 1.32), np.cos(A_) * R], -1).reshape(-1, 3), [0, -1, 0], .42, .008); v = hole(p).reshape(n, -1) > 0; i = v.argmax(1); q = p.reshape(n, -1, 3)[np.arange(n), i]
    return (np.roll(q, 1, 0) + 2 * q + np.roll(q, -1, 0)) / 4 if not start else np.vstack([q[:1], (q[:-2] + 2 * q[1:-1] + q[2:]) / 4, q[-1:]])
def armhole(f, sex, t, n=30):
    """เส้นวงแขนของเสื้อกั๊กที่ตัดด้วย sleeve(sex, t) ฝั่งซ้าย"""
    a = np.linspace(0, 2 * np.pi, n, endpoint=False); ts = np.linspace(.12, -.10, 56); T_, A_ = np.meshgrid(ts, a, indexing='ij')
    p = ray(f, SHOULDER + T_.reshape(-1, 1) * D, (np.cos(A_)[..., None] * E + np.sin(A_)[..., None] * Z).reshape(-1, 3), .35, .008); ok = (sleeve(sex, t)(p) < 0).reshape(len(ts), n) & (_len(p - SHOULDER) < .150).reshape(len(ts), n)
    q = p.reshape(len(ts), n, 3)[ok.argmax(0), np.arange(n)]; good = ok.any(0); i = np.arange(n); q = np.stack([np.interp(i, i[good], q[good, j], period=n) for j in range(3)], 1)
    for _ in range(4): q = (np.roll(q, 1, 0) + 2 * q + np.roll(q, -1, 0)) / 4
    for _ in range(4): q = q - gradient(f, q) * f(q)[:, None]
    return q
def pleats(f, lo, hi, count, out=.008, n=46, inn=.045, **k):
    """ผ้าคาดพับจีบซ้อนเหลื่อมกัน"""
    h = (hi - lo) / count; return [wrap(f, round_body(f, lo + h * (i + .5), n, **k), h * .60, out + .0035 * (i % 2), inn) for i in range(count)]
def necklace(sex, y=1.150, dip=.034, n=26, off=.004):
    f = union(H.torso(sex), H.neck(sex), k=.055); a = np.linspace(0, 2 * np.pi, n, endpoint=False); c = np.stack([0 * a, y - dip * np.cos(a), 0 * a - .008], 1)
    p = ray(f, c, np.stack([np.sin(a), -.55 * np.maximum(np.cos(a), 0) - .15, np.cos(a)], 1), .3, .005); return p + gradient(f, p) * off
def ruffle(path, up, down, width, waves, amp, thick=.0065, t=4, closed=True, sharp=1.):
    """ระบาย: ห้อยจากเส้น path ไปทาง down แล้วพลิ้วเป็นคลื่นออกทาง up"""
    p = np.asarray(path, float); n = len(p); up, down = np.broadcast_to(up, p.shape), np.broadcast_to(down, p.shape); a = np.arange(n) / (n if closed else n - 1) * 2 * np.pi * waves; k = np.linspace(0, 1, t); w = np.broadcast_to(width, n)
    rows = p[:, None] + down[:, None] * (w[:, None] * k)[..., None] + up[:, None] * (amp * (k ** sharp)[None] * (1 + np.cos(a))[:, None])[..., None]
    return sheet(rows, thick, ring=closed)

# ---------- ขนฟู ดอกไม้ และลายปะ ----------
def fur(f, path, half, out, closed=True, n=None, seed=3, lift=0., up=None):
    """ขอบขนฟูมีก้อนปุย · path อยู่บนผ้า f"""
    p = even(path, n, closed) if n else np.asarray(path, float); u = gradient(f, p) if up is None else up; return strip(p + u * lift, u, half, out, None, closed, .20, seed)
def bloom(at, c, r, petals=5, spin=0., out=.0045, dent=.40, fine=4):
    """ดอกไม้หรือดาวแบนติดผ้า ลายจึงไม่ยืดตามข้างตัวแบบลายในสี · fine=2 ได้ดาวแฉกคม"""
    m = petals * fine; a = np.arange(m) * 2 * np.pi / m; q = np.abs(np.cos(a * petals / 2)); rad = r * (1 - dent + dent * (q ** .55 if fine > 2 else q)); ring = np.stack([np.cos(a + spin), np.sin(a + spin)], 1) * rad[:, None]
    p, n = at(np.vstack([[0, 0], ring * .95, ring]) + c); h = np.r_[out, np.full(m, out), np.full(m, -.007)]; k = np.arange(m); j = (k + 1) % m
    t = np.vstack([np.c_[np.zeros(m, int), k + 1, j + 1], np.c_[1 + k, 1 + m + k, 1 + m + j], np.c_[1 + k, 1 + m + j, 1 + j]]); v = p + n * h[:, None]; b = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]); return v, (t if (b * n[t[:, 0]]).sum() > 0 else t[:, ::-1])
def pom(c, r, n=10, m=6, frill=.16):
    """พู่หรือดาวเรือง: ก้อนกลมผิวหยัก"""
    v, t = bead(0 * np.asarray(c, float), r, n, m); i = np.arange(len(v)); return v * (1 + frill * np.where((i + i // n) % 2, 1, -1))[:, None] + c, t
def crescent(at, c, r, out=.006):
    """พระจันทร์เสี้ยว"""
    a = np.linspace(-2.2, 2.2, 9); outer = np.stack([-np.cos(a) * r, np.sin(a) * r], 1) + c; inner = np.stack([-np.cos(a) * r * .62 + r * .34, np.sin(a) * r * .98], 1) + c; inner[[0, -1]] = outer[[0, -1]] + [.002, 0]; return patch(at, outer, inner, out, .004, 9, 1)
def panel_box(at, x0, x1, y0, y1, out=.0085, dip=.0):
    """กระเป๋าปะ ก้นแหลมลง dip"""
    return patch(at, [(x0, y0), (x0, y1)], [(x1, y0), (x1, y1)], out, .005) if not dip else patch(at, [((x0 + x1) / 2 - .004, y0 - dip), (x0, y0), (x0, y1)], [((x0 + x1) / 2 + .004, y0 - dip), (x1, y0), (x1, y1)], out, .005, 4, 2)
