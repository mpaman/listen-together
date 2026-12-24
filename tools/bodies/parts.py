"""ชิ้นเสื้อผ้าที่ใช้ซ้ำได้: เสื้อ กางเกง กระโปรง รองเท้า ถุงมือ ผ้าคลุม เข็มขัด กระดุม"""
from wear import *

NECK = (0, 1.215, .030)
def loose(r, drop=.0, top=.98, low=.60):
    """ผ้าหลวมขึ้นตรงชายเสื้อ"""
    return lambda p: r + drop * ease(top, low, p[:, 1]) * ease(.44, .36, np.abs(p[:, 0]))
def shirt(sex, r=.018, sleeve_t=None, hem=.56, neck=(.118, .100, .150), drop=.012, open_w=None, holes=()):
    """sleeve_t None = แขนยาวถึงข้อมือ · open_w = เปิดหน้ากว้างเท่าไร (ฟังก์ชันของความสูง)"""
    base = shirt_base(sex); hs = [ball(NECK, neck), *holes]
    if open_w: hs.append(lambda p: np.maximum(np.abs(p[:, 0]) - open_w(p[:, 1]), .01 - p[:, 2]))
    return cloth(base, loose(r, drop), above(hem), sleeve(sex, ARM_LEN - .015 if sleeve_t is None else sleeve_t), below(1.24), holes=hs)
def vest(sex, r, hem, v=None, *, arm=-.012, holes=()):
    """เสื้อกั๊ก วงแขนตามรอยต่อไหล่จริง ข้างตัวจึงไม่แหว่งทั้งชายและหญิง · v = เปิดหน้ากว้างเท่าไรที่ความสูงนั้น"""
    hs = [ball(NECK, (.122, .085, .150)), *holes]
    if v: hs.append(lambda p: np.maximum(np.abs(p[:, 0]) - v(p[:, 1]), .01 - p[:, 2]))
    return cloth(shirt_base(sex), r, above(hem), sleeve(sex, arm), below(1.24), holes=hs)
def vee(low, high, wide, gap=0): return lambda y: gap + wide * np.clip((y - low) / (high - low), 0, 1.6)

# ---------- ขอบผ้า: อิงผิวนอกของผ้าชิ้นนั้น จึงนูนกว่าผ้าเสมอ ไม่จมเป็นหย่อม ----------
def edge(g, lo, hi, out=.011, k=.009, deep=-.012, only=()):
    """แถบรอบชายผ้า g ช่วงความสูง lo..hi"""
    return cut(shell(g.outer, deep, out), below(hi), above(lo), *only, k=k)
def cuff(g, a, b, out=.011, k=.009, deep=-.012):
    """แถบรอบแขนเสื้อ g ช่วง a..b จากหัวไหล่"""
    along = lambda p: (p - SHOULDER) @ D
    return cut(shell(g.outer, deep, out), mirror(lambda p: along(p) - b), mirror(lambda p: a - along(p)), mirror(lambda p: .16 - p[:, 0]), mirror(lambda p: np.sqrt(np.maximum(((p - SHOULDER) ** 2).sum(1) - along(p) ** 2, 0)) - .20), k=k)
def facing(g, inner, width, lo, hi, out=.010, k=.008, slope=0):
    """ปกหรือสาบที่แนบไปกับหน้าเสื้อ: |x| จาก inner(y) กว้าง width(y)"""
    def flat(p):
        x, y = np.abs(p[:, 0]), p[:, 1]; a = inner(y)
        return np.maximum(a - x, x - a - width(y)) * .8
    return cut(shell(g.outer, -.010, out), flat, below(hi, slope), above(lo), lambda p: .012 - p[:, 2], k=k)
def flap(g, tri, out=.011, k=.009):
    """แผ่นสามเหลี่ยมหรือหลายเหลี่ยมนูนแนบหน้าเสื้อ เช่น ปกเชิ้ต · tri = มุมใน (x, y) ฝั่งซ้าย เรียงทวนเข็ม"""
    t = np.array(tri, float); n = np.roll(t, -1, 0) - t; n = np.stack([n[:, 1], -n[:, 0]], 1) / np.linalg.norm(n, axis=1)[:, None]
    if ((t.mean(0) - t[0]) @ n[0]) > 0: n = -n
    return mirror(cut(shell(g.outer, -.010, out), *[(lambda p, a=a, m=m: (p[:, :2] - a) @ m) for a, m in zip(t, n)], lambda p: .012 - p[:, 2], k=k))
def neck_stand(sex, r=.014, y=1.160, open_x=.0, w=None):
    """คอเสื้อตั้งรอบคอ ด้านหน้าเปิดได้ถึง open_x"""
    k = 1 if sex == 'm' else .88; w = (w or .108) * k; a0 = np.arcsin(min(1, open_x / w)) if open_x else 0
    a = np.linspace(a0, np.pi, 15); pts = np.stack([np.sin(a) * w, y - .034 * np.cos(a), np.cos(a) * w * 1.02 - .006], 1)
    return mirror(tube(pts, r))
def on_arm(sex, r, a, b, inner=-.004):
    """ปลอกรอบแขนช่วง a..b จากหัวไหล่"""
    arm = mirror(H.arm(sex)); f = cut(shell(arm, inner, r), sleeve(sex, b), mirror(lambda p: a - (p - SHOULDER) @ D), k=.010)
    f.solid = cut(grow(arm, r), sleeve(sex, b - .02), mirror(lambda p: a + .02 - (p - SHOULDER) @ D), k=.010); f.outer = grow(arm, r); return f
def band(base, r, lo, hi, inner=None, k=.010, tilt=0):
    return cut(shell(base, r - .022 if inner is None else inner, r), below(hi, tilt), above(lo, -tilt), k=k)
def pants(sex, r=.016, waist=.665, end=-.02, flare=0., holes=()):
    """สองขาแยกจากกันใต้เป้า ถ้าผ้าบานจนติดกันจะโดนขาสองข้างดึงฉีกตอนก้าว"""
    split = lambda p: smin2(.0045 - np.abs(p[:, 0]), .392 - p[:, 1], .02)
    return cloth(pants_base(sex), lambda p: r + flare * ease(.40, end, p[:, 1]), below(waist), above(end), holes=holes, also=(split,))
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
def shirt_collar(sex, g, spread=0., tip=1.040, out=.013):
    """ปกเชิ้ต: คอตั้งด้านหลัง กับแผ่นปกสองข้างแนบอก · spread = ปกแบะออกเท่าไรเมื่อไม่ติดกระดุม"""
    k = 1 if sex == 'm' else .88
    return union(neck_stand(sex, .015, 1.158, .030 + spread), flap(g, [((.012 + spread) * k, 1.105), ((.105 + spread * .4) * k, 1.200), ((.118 + spread * .6) * k, 1.090), ((.072 + spread) * k, tip)], out), k=.012)

# ---------- เท้า ----------
def last(sex):
    """หุ่นรองเท้า: เท้าที่หุ้มปลายนิ้วแล้ว นิ้วจึงไม่ทะลุหัวรองเท้า"""
    s = 1 if sex == 'm' else .9; t = H.TALL
    return mirror(cut(union(H.foot(sex, False), ball((.166, -.166 - t, .140 * s), (.071 * s, .040, .072 * s)), k=.035), half((0, -1, 0), (0, H.FLOOR, 0)), k=.018))
def shoe(w, sex, upper, sole, *, top=None, r=.016, sole_h=.034, lace=None, toe=None):
    """รองเท้าผ้าใบ/บูต: ตัวรองเท้า พื้น และเชือก"""
    foot = last(sex); top = H.ANKLE[1] - .012 if top is None else top
    shaft = union(foot, mirror(cut(H.leg(sex), below(top + .05))), k=.03)
    body = cloth(shaft, lambda p: r + .006 * ease(H.FLOOR + .10, H.FLOOR + .03, p[:, 1]), below(top), deep=-.010)
    w.add(body, upper, 2600, (-.36, H.FLOOR - .03, -.22), (.36, top + .04, .36), .0078)
    w.add(cut(grow(foot, r + .015), below(H.FLOOR + sole_h), above(H.FLOOR - .003), k=.012), sole, 1000, (-.36, H.FLOOR - .02, -.22), (.36, H.FLOOR + .08, .38), .0075)
    if toe is not None: w.add(cut(grow(foot, r + .014), below(H.FLOOR + .085, .12), half((0, .35, -1), (0, H.FLOOR + .05, .125)), k=.012), toe, 700, (-.36, H.FLOOR - .02, .05), (.36, H.FLOOR + .16, .38), .0072)
    if lace is not None:
        s = 1 if sex == 'm' else .9; bars = []
        for i in range(3):
            c = front(shaft, .170, H.FLOOR + .092 + .022 * i) + [0, 0, r + .004]; bars.append(tube([c + [-.036 * s, -.004, -.012], c + [0, .003, 0], c + [.036 * s, -.004, -.012]], .0075))
        w.add(mirror(union(*bars)), lace, 420, (-.36, H.FLOOR, -.05), (.36, H.FLOOR + .22, .36), .006)
def boots(w, sex, upper, sole, top=.02, cuff=None, r=.020):
    shoe(w, sex, upper, sole, top=top, r=r, sole_h=.036)
    if cuff is not None: w.add(band(mirror(H.leg(sex)), r + .017, top - .030, top + .028), cuff, 1000, (-.36, top - .08, -.22), (.36, top + .08, .22), .0085)
def socks(sex, top, r=.008): return cloth(mirror(H.leg(sex)), r, below(top), above(H.ANKLE[1] - .055), deep=-.006)  # ปลายจมในรองเท้า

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
def skirt_weights(top=.66, hem=0):
    """กระโปรงมีข้อของตัวเอง 4 ฝั่ง (หน้า/หลัง ซ้าย/ขวา) ฝั่งละสองท่อน เว็บหมุนให้พ้นขาเสมอ (people-skirt.js)
    ไม่ผูกกับหน้าแข้ง เตะขาไปหลังแล้วผ้าจึงไม่กลับด้านหรือฉีก"""
    def f(p):
        w = np.zeros((len(p), len(H.BONES))); y = p[:, 1]; t = ease(top, .46, y); low = ease(.38, .14, y)
        turn = np.degrees(np.arctan2(p[:, 0], p[:, 2] + .004)) % 360  # 0 = หน้า 90 = ซ้ายของตัว
        w[:, H.IDX['hips']] = 1 - t
        for name, at in (('fl', 45), ('bl', 135), ('br', 225), ('fr', 315)):
            k = .5 + .5 * np.cos(np.radians(np.clip(np.abs((turn - at + 180) % 360 - 180) * 2, 0, 180)))
            w[:, H.IDX['skirt' + name]] = t * k * (1 - low); w[:, H.IDX['hem' + name]] = t * k * low
        return w
    return f
def skirt(rows, folds=9, deep=.05, thick=.011, sex='m', gap=.034, bare=-1):
    """กระโปรงจีบ: rows = (สูง กว้างครึ่ง ลึกครึ่ง) บนลงล่าง จีบลึกขึ้นตรงชาย"""
    rows = sorted(rows); ys = [r[0] for r in rows]; lo, hi = ys[0], ys[-1]; cone_, legs = slices([(y, 0, -.004, w, d) for y, w, d in rows], 2.05), pants_base(sex)
    side = lambda p: cone_(np.stack([p[:, 0], np.clip(p[:, 1], lo + .031, hi - .031), p[:, 2]], 1))  # ไม่ให้ก้นกรวยปิดปากกระโปรง
    f = lambda p: smin2(side(p), legs(p) - gap, .06)  # ห่างจากสะโพกและต้นขาเสมอ กางเกงข้างในจึงไม่โผล่
    def g(p):
        a = np.arctan2(p[:, 0], p[:, 2] + .004); k = ease(hi - .04, lo, p[:, 1])
        return f(p) - deep * k * .5 * np.cos(a * folds)
    out = cut(lambda p: np.abs(g(p) + thick) - thick, below(hi), above(lo), k=.008)
    out.solid = cut(lambda p: g(p) + .004, below(hi), above(max(lo + INSET, bare)))  # bare = ขาเปล่าใต้ความสูงนี้ไม่ซ่อน
    out.outer = g; out.thick = thick; return out
def skirt_edge(g, lo, hi, out=.010, *only): return cut(shell(g.outer, -2 * g.thick - out * .6, out), below(hi), above(lo), *only, k=.009)
def cape_weights(p):
    w = np.zeros((len(p), len(H.BONES))); y = p[:, 1]; a, b, c = ease(1.12, 1.03, y), ease(.88, .72, y), ease(.58, .42, y)
    w[:, H.IDX['chest']] = 1 - a; w[:, H.IDX['cape1']] = a * (1 - b); w[:, H.IDX['cape2']] = a * b * (1 - c); w[:, H.IDX['cape3']] = a * b * c; return w
def cape(bottom=.12, top=1.125, w0=.175, w1=.33, z0=-.190, z1=-.275, folds=26, thick=.010):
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
    ring = mirror(tube([(.030 * k, 1.090, .150), (.095 * k, 1.140, .108), (.140 * k, 1.168, .010), (.128 * k, 1.168, -.095), (0, 1.160, -.150)], [.022, .036, r * .95, r * 1.10, r * 1.15]))
    sack = union(ball((0, 1.075, -.185), (.165 * k, .120, .070)), ball((0, .985, -.190), (.085 * k, .075, .045)), k=.06)
    return minus(union(ring, sack, k=.05), ball((0, 1.27, -.015), (.112 * k, .13, .125)), k=.02)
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
