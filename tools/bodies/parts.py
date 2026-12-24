"""ชิ้นเสื้อผ้าที่ใช้ซ้ำได้: เสื้อ กางเกง กระโปรง รองเท้า ถุงมือ ผ้าคลุม เข็มขัด กระดุม"""
from wear import *

NECK = (0, 1.215, .030)
def loose(r, drop=.0, top=.98, low=.60):
    """ผ้าหลวมขึ้นตรงชายเสื้อ"""
    return lambda p: r + drop * ease(top, low, p[:, 1]) * ease(.36, .30, np.abs(p[:, 0]))
def shirt(sex, r=.018, sleeve_t=None, hem=.56, neck=(.118, .100, .150), drop=.012, open_w=None, holes=()):
    """sleeve_t None = แขนยาวถึงข้อมือ · open_w = เปิดหน้ากว้างเท่าไร (ฟังก์ชันของความสูง)"""
    base = shirt_base(sex); hs = [ball(NECK, neck), *holes]
    if open_w: hs.append(lambda p: np.maximum(np.abs(p[:, 0]) - open_w(p[:, 1]), .01 - p[:, 2]))
    f = cloth(base, loose(r, drop), above(hem), sleeve(ARM_LEN - .015 if sleeve_t is None else sleeve_t), below(1.22), holes=hs)
    if sleeve_t is None or sleeve_t > .2: return f
    return f
def on_arm(sex, r, a, b, inner=-.004):
    """ปลอกรอบแขนช่วง a..b จากหัวไหล่"""
    arm = mirror(H.arm(sex)); f = cut(shell(arm, inner, r), sleeve(b), mirror(lambda p: a - (p - SHOULDER) @ D), k=.010)
    f.solid = cut(grow(arm, r), sleeve(b), mirror(lambda p: a - (p - SHOULDER) @ D), k=.010); return f
def band(base, r, lo, hi, inner=None, k=.010, tilt=0):
    return cut(shell(base, r - .022 if inner is None else inner, r), below(hi, tilt), above(lo, -tilt), k=k)
def pants(sex, r=.016, waist=.665, end=-.02, flare=0., holes=()):
    legs = pants_base(sex)
    return cloth(legs, lambda p: r + flare * ease(.40, end, p[:, 1]), below(waist), above(end), holes=holes)
def ribbon(at, n, w, h, d=.010, r=.006):
    """แผ่นเล็กติดหน้าตัว เช่น กระเป๋า ป้าย"""
    return box(at, (w, h, d), r)
def front(f, x, y, z0=.6):
    """จุดบนผิวด้านหน้าที่ (x, y)"""
    lo, hi = 0., z0
    for _ in range(24):
        m = (lo + hi) / 2
        if f(np.array([[x, y, m]]))[0] < 0: lo = m
        else: hi = m
    return np.array([x, y, lo])
def back(f, x, y): return front(lambda p: f(p * [1, 1, -1]), x, y) * [1, 1, -1]
def buttons(f, ys, r=.013, x=0.): return union(*[ball(front(f, x, y), (r, r, r * .55)) for y in ys])
def collar(sex, r=.016, y=1.140, w=None, open_front=False):
    w = w or (.108 if sex == 'm' else .094)
    return hoop(y, w, w * .90, r, cz=-.010, wave=-.020)
def shirt_collar(sex, r=.012, gap=.02):
    """ปกเชิ้ต สองแฉกหน้า"""
    k = 1 if sex == 'm' else .88
    pts = [(.018, 1.115, .118), (.075, 1.165, .085), (.105, 1.185, .0), (.080, 1.190, -.085), (0, 1.192, -.105)]
    wing = tube([(.020, 1.118, .122), (.060, 1.128, .124), (.088, 1.100, .118)], [.012, .018, .006])
    return mirror(union(*[tube([(x * k, y, z * k) for x, y, z in pts], .016), moved(wing, np.array([[k, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, (k - 1) * .10], [0, 0, 0, 1.]])) if k == 1 else tube([(x * k, y, z * k + .004) for x, y, z in ((.020, 1.118, .122), (.060, 1.128, .124), (.088, 1.100, .118))], [.012, .018, .006])], k=.012))

# ---------- เท้า ----------
def shoe(w, sex, upper, sole, *, top=None, r=.016, sole_h=.034, lace=None, toe=None):
    """รองเท้าผ้าใบ/บูต: ตัวรองเท้า พื้น และเชือก"""
    foot = mirror(H.foot(sex, False)); top = H.ANKLE[1] - .012 if top is None else top
    shaft = union(foot, mirror(cut(H.leg(sex), below(top + .05))), k=.03)
    body = cloth(shaft, lambda p: r + .006 * ease(H.FLOOR + .10, H.FLOOR + .03, p[:, 1]), below(top), deep=-.010)
    w.add(body, upper, 2400, (-.36, H.FLOOR - .02, -.22), (.36, top + .04, .34), .0085)
    w.add(cut(grow(foot, r + .013), below(H.FLOOR + sole_h), above(H.FLOOR - .003), k=.012), sole, 900, (-.36, H.FLOOR - .02, -.22), (.36, H.FLOOR + .08, .36), .008)
    if toe is not None: w.add(cut(grow(foot, r + .010), below(H.FLOOR + .085, .12), half((0, .35, -1), (0, H.FLOOR + .05, .125)), k=.012), toe, 500, (-.36, H.FLOOR - .02, .05), (.36, H.FLOOR + .16, .36), .008)
    if lace is not None:
        s = 1 if sex == 'm' else .9; bars = []
        for i in range(3):
            c = front(shaft, .170, H.FLOOR + .092 + .022 * i) + [0, 0, r + .004]; bars.append(tube([c + [-.036 * s, -.004, -.012], c + [0, .003, 0], c + [.036 * s, -.004, -.012]], .0075))
        w.add(mirror(union(*bars)), lace, 360, (-.36, H.FLOOR, -.05), (.36, H.FLOOR + .22, .36), .006)
def boots(w, sex, upper, sole, top=.02, cuff=None, r=.020):
    shoe(w, sex, upper, sole, top=top, r=r, sole_h=.036)
    if cuff is not None: w.add(band(mirror(H.leg(sex)), r + .016, top - .030, top + .028), cuff, 700, (-.36, top - .08, -.22), (.36, top + .08, .22), .0085)
def socks(sex, top, r=.008): return cloth(union(mirror(H.leg(sex)), mirror(H.foot(sex, False)), k=.03), r, below(top), deep=-.006)

# ---------- มือ ----------
def gloves(w, sex, slot, r=.009, end=None):
    """ถุงมือสองแบบ แบกับกำ สลับพร้อมมือเปล่า"""
    end = ARM_LEN - .055 if end is None else end
    for grip in (False, True):
        base = union(H.hand(sex, grip), H.arm(sex), k=.022); f = cut(grow(base, r), lambda p: end - (p - SHOULDER) @ D, k=.008)
        if not grip: f.solid = f
        w.add(f, slot, 1000, (.36, .36, -.20), (.86, .86, .22), .0085, sym=False, name='gripl' if grip else 'openl')
        g = lambda p, f=f: f(p * [-1, 1, 1])
        if not grip: g.solid = g
        w.add(g, slot, 1000, (-.86, .36, -.20), (-.36, .86, .22), .0085, sym=False, name='gripr' if grip else 'openr')

# ---------- ผ้าห้อย ----------
def skirt_weights(top, hem, legs=1.0):
    """ผ้าหนึ่งจุดผูกได้ 4 กระดูก: บน = สะโพกกับต้นขาสองข้าง ล่าง = ต้นขากับหน้าแข้งสองข้าง (เกินแล้วโดนตัดทิ้ง ผ้าจะฉีกตรงรอยต่อ)"""
    def f(p):
        w = np.zeros((len(p), len(H.BONES))); y = p[:, 1]; t = ease(top, .40, y) * legs
        wide = .10 + .22 * ease(.36, .06, y); s = ease(-wide, wide, p[:, 0]); low = ease(.36, .08, y) * .86  # ชายผ้าใต้เข่าตามหน้าแข้ง นั่งแล้วผ้าจึงทิ้งลง ไม่บานออก
        w[:, H.IDX['hips']] = 1 - t
        for side, k in (('l', s), ('r', 1 - s)):
            w[:, H.IDX['upperleg' + side]] = t * k * (1 - low); w[:, H.IDX['lowerleg' + side]] = t * k * low
        return w
    return f
def skirt(rows, folds=9, deep=.05, thick=.011, sex='m', gap=.034, bare=-1):
    """กระโปรงจีบ: rows = (สูง กว้างครึ่ง ลึกครึ่ง) บนลงล่าง จีบลึกขึ้นตรงชาย"""
    rows = sorted(rows); ys = [r[0] for r in rows]; lo, hi = ys[0], ys[-1]; cone_, legs = slices([(y, 0, -.004, w, d) for y, w, d in rows], 2.05), pants_base(sex)
    f = lambda p: smin2(cone_(p), legs(p) - gap, .06)  # ห่างจากสะโพกและต้นขาเสมอ กางเกงข้างในจึงไม่โผล่
    def g(p):
        a = np.arctan2(p[:, 0], p[:, 2] + .004); k = ease(hi - .04, lo, p[:, 1])
        return f(p) - deep * k * .5 * np.cos(a * folds)
    out = cut(lambda p: np.abs(g(p) + thick) - thick, below(hi), above(lo), k=.008); out.solid = cut(lambda p: g(p) + .004, below(hi), above(max(lo + .02, bare))); return out  # bare = ขาเปล่าใต้ความสูงนี้ไม่ซ่อน ก้าวยาวแล้วขาจะได้ไม่ขาดท่อน
def cape_weights(p):
    w = np.zeros((len(p), len(H.BONES))); y = p[:, 1]; a, b, c = ease(1.12, 1.03, y), ease(.88, .72, y), ease(.58, .42, y)
    w[:, H.IDX['chest']] = 1 - a; w[:, H.IDX['cape1']] = a * (1 - b); w[:, H.IDX['cape2']] = a * b * (1 - c); w[:, H.IDX['cape3']] = a * b * c; return w
def cape(bottom=.12, top=1.125, w0=.175, w1=.33, z0=-.125, z1=-.235, folds=26, thick=.010):
    def f(p):
        y = p[:, 1]; t = np.clip((top - y) / (top - bottom), 0, 1); half_w = w0 + (w1 - w0) * t ** .8
        z = z0 + (z1 - z0) * np.sqrt(t) + 1.0 * p[:, 0] ** 2 * (1.35 - t) + .017 * t * np.cos(p[:, 0] * folds)
        d = np.abs(p[:, 2] - z) * .82 - thick
        return smax2(smax2(d, np.abs(p[:, 0]) - half_w, .012), smax2(y - top, bottom + .035 * np.cos(p[:, 0] * 9) - y, .012), .012)
    return f
CAPE_BOX = ((-.42, .02, -.42), (.42, 1.20, .10))
def hood_down(sex, r=.052):
    """ฮู้ดพับไว้หลังคอ"""
    k = 1 if sex == 'm' else .90
    ring = mirror(tube([(.045 * k, 1.085, .128), (.105 * k, 1.130, .080), (.140 * k, 1.150, -.010), (.105 * k, 1.150, -.110), (0, 1.140, -.150)], [.026, .038, r * .95, r * 1.05, r * 1.1]))
    sack = ball((0, 1.045, -.165), (.125 * k, .115, .062))
    return minus(union(ring, sack, k=.05), ball((0, 1.24, -.02), (.112 * k, .12, .120)), k=.02)
def on_chest(base, r, shape):
    """ลายนูนติดผิวผ้า เช่น ตัวเลข ตรา: shape = ฟังก์ชัน 2 มิติจาก (x, y)"""
    at = r if callable(r) else (lambda p: r)
    return cut(shell(base, lambda p: at(p) - .012, lambda p: at(p) + .0045), shape, lambda p: .0 - p[:, 2], k=.004)
def strokes(lines, w=.014):
    """เส้นตัวอักษรบนหน้าอก"""
    fs = [(np.array(a, float), np.array(b, float)) for a, b in lines]
    def f(p):
        q = p[:, :2]; d = np.full(len(p), 9.)
        for a, b in fs: ab = b - a; t = np.clip((q - a) @ ab / (ab @ ab), 0, 1); d = np.minimum(d, np.hypot(*(q - a - t[:, None] * ab).T))
        return d - w
    return f
