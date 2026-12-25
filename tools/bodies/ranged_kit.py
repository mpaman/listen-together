"""ชิ้นที่นักธนูกับจอมเวทใช้ร่วมกัน: ของห้อยเข็มขัด เชือกร้อย ผ้าคลุมชายใบไม้ ถุงมือครึ่งนิ้ว"""
import numpy as np
from parts import *
from cut_kit import *

def cast(f, at, way, far=.8):
    """ยิงเส้นจากในตัว at ออกไปทาง way คืนจุดบนผิวนอกสุด ของที่แขวนจึงแตะผ้าพอดี ไม่จมไม่ลอย"""
    at, way = np.array(at, float), np.array(way, float); way = way / np.linalg.norm(way)
    t = np.linspace(0, far, 400); d = f(at + t[:, None] * way); inside = np.nonzero(d < 0)[0]
    return at + way * (t[inside[-1]] if len(inside) else 0)
def around(f, turn, y):
    """จุดบนผิว f ที่มุม turn องศา (0 หน้า 90 ซ้ายของตัว 180 หลัง) พร้อมทิศชี้ออก"""
    a = np.radians(turn); way = np.array([np.sin(a), 0, np.cos(a)]); return cast(f, (0, y, 0), way), way
def facing_out(way, tilt=0):
    """แกนของชิ้นที่แปะข้างตัว: x ไปทางซ้ายของคนมอง y ขึ้น z ชี้ออก · tilt = เอียงในระนาบผิว (องศา)"""
    z = way / np.linalg.norm(way); x = np.cross([0, 1, 0], z); x /= np.linalg.norm(x); y = np.cross(z, x); t = np.radians(tilt)
    return np.stack([x * np.cos(t) + y * np.sin(t), y * np.cos(t) - x * np.sin(t), z], 1)
def placed(f, at, m):
    """ปั้นชิ้นในพิกัดของตัวเอง (z ชี้ออกจากตัว) แล้ววางที่ at"""
    return lambda p: f((p - at) @ m)
def stick(weigh, at):
    """ของแข็งที่แขวนบนผ้า: ทั้งชิ้นใช้น้ำหนักเดียวกับผ้าตรงจุดแขวน จึงตามผ้าไปโดยไม่บิด"""
    w = weigh(np.array([at], float)); return lambda p: np.repeat(w, len(p), 0)
def near(pts, r):
    """บริเวณรอบเส้น ใช้ตัดแถบโค้งบนผิวผ้า"""
    return tube(pts, r)
def seam(g, pts, r=.0065, out=.002):
    """เส้นเชือกหรือตะเข็บนูนวางตามผิว g: pts = [(มุมรอบตัว, สูง)...]"""
    fine = np.linspace(0, len(pts) - 1, (len(pts) - 1) * 6 + 1); idx = np.arange(len(pts)); pts = np.array(pts, float)
    line_ = []
    for a, y in zip(np.interp(fine, idx, pts[:, 0]), np.interp(fine, idx, pts[:, 1])):
        q, way = around(g, a, y); line_.append(q + way * out)
    return tube(line_, r)
def leaf(at, tip, wide, thick, up):
    """ใบไม้แบนปลายแหลม มีสันกลาง: จากโคน at ถึงปลาย tip · up = ทิศหน้าใบ"""
    at, tip, up = np.array(at, float), np.array(tip, float), np.array(up, float); y = tip - at; L = np.linalg.norm(y); y /= L
    x = np.cross(y, up); x /= np.linalg.norm(x); z = np.cross(x, y)
    def f(p):
        q = p - at; u, v, n = q @ y / L, q @ x, q @ z; w = wide * np.sqrt(np.clip(np.sin(np.pi * np.clip(u, 0, 1) ** .72), 0, 1)) * (1 - .35 * np.clip(u, 0, 1))
        side = np.abs(v) - w; ends = np.maximum(-u, u - 1) * L
        return smax2(np.maximum(side * .75, ends), np.abs(n + .25 * np.abs(v)) - thick * (1.2 - .5 * np.abs(v) / wide), .004)
    return f
def rounded(half_, r, bulge=0):
    """กล่องมนในพิกัดตัวเอง · bulge = ท้องป่องด้านหน้า"""
    b = box((0, 0, 0), half_, r); return union(b, ball((0, -half_[1] * .15, half_[2] * .5), (half_[0] * .82, half_[1] * .75, half_[2] * .5 + bulge)), k=.012) if bulge else b

def half_glove(sex, grip, r=.011):
    """ถุงมือครึ่งนิ้ว: หุ้มฝ่ามือกับโคนนิ้ว ปลายนิ้วเป็นมือจริง สีผิวจึงตรงกับคนใส่"""
    s = 1 if sex == 'm' else .88
    parts = [ball((.085 * s, -.004, 0), (.088 * s, .038 * s, .066 * s)), cone((-.04, 0, 0), (.05, 0, 0), .044 * s, .045 * s)]
    for z in (.046, .016, -.015, -.044): parts.append(cone((.10 * s, .006, z * s), (.142 * s, .003, z * s * 1.04), .023 * s, .022 * s))
    parts.append(cone((.04 * s, -.008, .042 * s), (.092 * s, -.046, .066 * s) if grip else (.080 * s, -.020, .080 * s), .029 * s, .028 * s))
    return H.moved(grow(union(*parts, k=.016), r), H.HAND_AT)
def half_gloves(w, sex, slot, end):
    for grip in (False, True):
        f = cut(union(half_glove(sex, grip), grow(H.arm(sex), .010), k=.02), lambda p: end - (p - SHOULDER) @ D, k=.008)
        for side in (1, -1):
            g = lambda p, f=f, side=side: f(p * [side, 1, 1])
            if not grip: g.solid = cut(lambda p, f=f, side=side: f(p * [side, 1, 1]) + .004, lambda p, side=side: ((p * [side, 1, 1]) - H.WRIST) @ D - .085)
            w.add(g, slot, 1100, (.36, .36, -.20) if side > 0 else (-.86, .36, -.20), (.86, .86, .22) if side > 0 else (-.36, .86, .22), .0075, sym=False, name=('grip' if grip else 'open') + 'lr'[side < 0])

def bell_skirt(rows, folds, deep, thick=.011, sex='m', gap=.034):
    """กระโปรงจีบเหมือน skirt() ใน parts.py แต่ข้างในกลวงจริง: ของเดิมมีฝาก้นกรวยตื้นแค่ 3 ซม. บวกจีบแล้วเกิดใยผ้าขวางใต้ชาย เห็นตอนวิ่งกับล้ม"""
    rows = sorted(rows); lo, hi = rows[0][0], rows[-1][0]; far = [(lo - .3, *rows[0][1:]), *rows, (hi + .3, *rows[-1][1:])]
    cone_, legs = slices([(y, 0, -.004, w, d) for y, w, d in far], 2.05), pants_base(sex)
    side = lambda p: cone_(np.stack([p[:, 0], np.clip(p[:, 1], lo, hi), p[:, 2]], 1))
    def g(p):
        a = np.arctan2(p[:, 0], p[:, 2] + .004); return smin2(side(p), legs(p) - gap, .06) - deep * ease(hi - .04, lo, p[:, 1]) * .5 * np.cos(a * folds)
    out = cut(lambda p: np.abs(g(p) + thick) - thick, below(hi), above(lo), k=.008); out.solid = cut(lambda p: g(p) + .004, below(hi), above(lo + INSET)); out.outer = g; out.thick = thick; return out

def leaf_cape(bottom, top, w0, w1, z0, z1, lobes=5, tip=.060, folds=22, thick=.010):
    """ผ้าคลุมหลังชายเป็นใบไม้ปลายแหลม · คืน (ผ้า, ขอบ, เส้นใบ)"""
    def frame(p):
        y = p[:, 1]; t = np.clip((top - y) / (top - bottom), 0, 1); wide = w0 + (w1 - w0) * t ** .8
        z = z0 + (z1 - z0) * np.sqrt(t) + 1.0 * p[:, 0] ** 2 * (1.35 - t) + .017 * t * np.cos(p[:, 0] * folds)
        s = p[:, 0] / wide * lobes / 2 + .5 * (lobes % 2); c = np.abs(s - np.floor(s) - .5) * 2  # 0 กลางใบ 1 รอยต่อใบ
        long_ = 1 - .30 * np.abs(p[:, 0] / wide)  # ใบกลางยาวกว่าใบข้าง
        return y, wide, z, c, bottom + tip * c ** 1.7 + .06 * (1 - long_), 1 / np.sqrt(1 + (tip * 1.7 * c ** .7 * lobes / wide) ** 2)  # ตัวหลังแก้ระยะตามความชันของขอบใบ ขอบจึงหนาเท่ากันทั้งเส้น
    def body(p, extra=0.):
        y, wide, z, c, low, flat = frame(p)
        return smax2(smax2(np.abs(p[:, 2] - z) * .82 - thick - extra, np.abs(p[:, 0]) - wide - extra, .012), smax2(y - top, (low - y) * flat - extra, .012), .010)
    def trim(p):
        y, wide, z, c, low, flat = frame(p); rim = np.minimum(wide - np.abs(p[:, 0]), (y - low) * flat)
        return smax2(body(p, .006), smax2(rim - .014, y - top + .04, .006), .006)
    def veins(p):
        y, wide, z, c, low, flat = frame(p); mid = c * wide / lobes
        return smax2(body(p, .008), smax2(mid - .0075 * ease(.26, .06, y - low), smax2(low + .010 - y, y - low - .22, .01), .004), .004)
    return body, trim, veins
def laces(g, ys, wide=.030, r=.0062, x0=0., hole=.0095):
    """เชือกไขว้กับตาไก่บนหน้าเสื้อ g · คืน (เชือก, ตาไก่)"""
    pts = lambda s, y: on(g, x0 + s * wide, y, .003); strings, eyes = [], []
    for a, b in zip(ys[:-1], ys[1:]):
        for s in (-1, 1): strings.append(tube([pts(s, a), on(g, x0, (a + b) / 2, .010), pts(-s, b)], r))
    low = ys[-1]
    for s in (-1, 1):  # โบผูกปลายเชือก
        k = on(g, x0, low - .006, .012); strings += [tube([k, k + [s * .022, .012, .006], k + [s * .034, -.004, .004], k + [s * .014, -.010, .004], k], [r] * 5), tube([k, k + [s * .010, -.026, .004], k + [s * .016, -.050, .002]], [r, r, r * 1.3])]
        eyes += [ball(pts(s, y), (hole, hole, .006)) for y in ys]
    return union(*strings), union(*eyes)
def boot_laces(sex, top, r, rungs=5):
    """เชือกรองเท้าไขว้ขึ้นหน้าแข้ง (ข้างเดียว ใช้กับ mirror)"""
    f = union(H.leg(sex), H.foot(sex, False), k=.05); s = 1 if sex == 'm' else .9; pts = []
    for y in np.linspace(H.FLOOR + .115, top - .045, rungs):
        c = leg_at(sex, max(y, H.ANKLE[1])); x = .168 if y < H.ANKLE[1] else c[0]
        q = cast(f, (x, y, c[2]), (0, .35 if y < H.FLOOR + .15 else 0, 1), .4); pts.append(q + [0, 0, r])
    return union(*[tube([a + [k * .026 * s, 0, -.008], (a + b) / 2 + [0, 0, .003], b + [-k * .026 * s, 0, -.008]], .0066) for a, b in zip(pts[:-1], pts[1:]) for k in (-1, 1)])
def knee_pad(sex, r=.026, tall=.070, wide=.056):
    c = H.KNEE; x = leg_at(sex, c[1])[0]
    return mirror(cut(shell(H.leg(sex), .014, r), lambda p: (np.hypot((p[:, 0] - x) / wide, (p[:, 1] - c[1] - .005) / tall) - 1) * wide * .8, lambda p: -p[:, 2] + .004, k=.010))

def sleeve_rim(g, sex, t, wide=.018, out=.009):
    """กุ๊นปากแขน ตามแนวตัดของแขนเสื้อจริง จึงไม่กินเข้ามาถึงหน้าอก"""
    a, b = sleeve(sex, t + .003), sleeve(sex, t - wide); return cut(shell(g.outer, -.014, out), a, lambda p: -b(p), k=.007)
def strip(g, turn, wide, lo, hi, out=.010, deep=-.006):
    """ชายผ้าพาดยาวแนบกระโปรง g ที่มุม turn"""
    t = np.radians(turn); off = lambda p: np.abs(p[:, 0] * np.cos(t) - p[:, 2] * np.sin(t)) - wide
    return cut(shell(g.outer, deep, out), off, lambda p: -(p[:, 0] * np.sin(t) + p[:, 2] * np.cos(t)), above(lo), below(hi), k=.007)
def motifs(g, y, n, wide, tall, out=.013, shift=0.):
    """ลายปักข้าวหลามตัดเรียงรอบชายผ้า"""
    def cell(p):
        a = np.arctan2(p[:, 0], p[:, 2] + .004) / (2 * np.pi) * n + shift; r = np.hypot(p[:, 0], p[:, 2]); u = np.abs(a - np.round(a)) * 2 * np.pi * r / n
        return (np.sqrt(u / wide + 1e-6) + np.sqrt(np.abs(p[:, 1] - y) / tall + 1e-6) - 1) * wide * .62  # ข้างเว้าเข้า เป็นดาวสี่แฉก
    return cut(shell(g.outer, -.004, out), cell, k=.004)
def budget(w, most):
    """ย่อจำนวนสามเหลี่ยมให้ทั้งชุดอยู่ในงบ ชิ้นจิ๋วไม่ย่อจนเสียทรง
    กระโปรงกับผ้าคลุมผืนใหญ่ไม่ย่อ เพราะตอนนั่งผ้าพับแรง ถ้าสามเหลี่ยมหยาบ ชั้นในจะโผล่เป็นรอยขาดบนตัก"""
    keep = lambda q: (q['weigh'] is not None and q['h'] >= .0082 and q['tris'] >= 2300) or q['tris'] <= 200
    held = sum(q['tris'] for q in w.pieces if keep(q)); rest = sum(q['tris'] for q in w.pieces if not keep(q)); k = min(1, (most - held) / rest)
    for q in w.pieces:
        if not keep(q): q['tris'] = int(max(200, q['tris'] * k))
    return w
