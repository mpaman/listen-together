"""ชุดมีดคู่: หนังซ้อนชั้นเดินด้าย ผ้าพันคอยับหลายทบ สายสะพายมีดซัด ซองมีดที่ต้นขา และบูตพันผ้า
แยกค่าน้ำหนักสีเป็นสามระดับ (เสื้ออ่อน หนังกลาง กางเกงเข้ม) จากไกลจึงไม่กลืนเป็นก้อนดำ · ชายมีชายเสื้อยาวสองแฉกกับบ่าหนังข้างเดียว หญิงมีชายเสื้อสั้นปลายแหลม โบว์หลัง และบูตสูง"""
from melee_kit import *
from armor import chest_w, pauldron

SCARF, DEEP, SHIRT, TAN, INK, STEEL, BRASS, THREAD, WRAP, STRAP, GEM = range(11)
TONES = [tone('#c22f40', 'knit', 0, 'main'), tone('#3f3d5e', 'cloth', 0, 'deep'), tone('#a9a3bd', 'cloth'), tone('#94613f', 'leather'), tone('#332832', 'leather'), tone('#d3d8e4', 'steel'), tone('#dcae52', 'gold'),
         tone('#f0dfbb', 'cloth'), tone('#cdbb9b', 'cloth'), tone('#5d3b2c', 'leather'), tone('#b05cff', 'gem', .3)]
SHEATH = 'upperleg'

def sash(outer, slope, drop, width, out, *only, inner=-.012):
    """สายสะพายเฉียงรอบตัว: เส้นกลางคือ y = drop + slope * x ทั้งหน้าและหลัง"""
    n = np.hypot(1, slope); return cut(shell(outer, inner, out), lambda p: np.abs(p[:, 1] - drop - slope * p[:, 0]) / n - width, *only, k=.007)
def sash_pts(outer, slope, drop, xs, off, out, back_=False):
    """จุดบนสายเฉียง ใช้วางตะเข็บ หมุด และมีด"""
    f = back if back_ else front; return np.array([f(outer, x, drop + slope * x + off) + [0, 0, -out if back_ else out] for x in xs])

def scarf(w, sex, coat):
    """ผ้าคลุมอกพับเป็นชั้น ปลอกคอสามทบ ปม และชายสองเส้นมีพู่"""
    k = 1 if sex == 'm' else .9; m = sex == 'm'
    bib = lambda p: np.where(p[:, 2] > 0, .985 + 1.05 * np.abs(p[:, 0]) - p[:, 1], 1.055 + .55 * np.abs(p[:, 0]) - p[:, 1]) * .7
    folds = lambda p: .026 + .0065 * np.cos((p[:, 1] - 1.1 * np.abs(p[:, 0]) * np.sign(p[:, 2] + .001)) * 150) * ease(1.14, 1.08, p[:, 1])
    w.add(cut(shell(coat, -.010, folds), bib, lambda p: np.abs(p[:, 0]) - .165 * k, below(1.150), k=.012), SCARF, 1700, (-.24, .93, -.26), (.24, 1.20, .28), .0076)
    a = np.linspace(0, 2 * np.pi, 33)[:-1]; coil = lambda y, r, t, q, s: tube(np.stack([r * k * np.sin(a), y + q * np.sin(a * 2 + s) - .010 * np.cos(a), r * .97 * k * np.cos(a) + .004], 1), t * (1 + .16 * np.sin(a * 3 + s * 2)), closed=True)
    w.add(union(coil(1.120, .130, .034, .010, .4), coil(1.152, .124, .034, .012, 2.1), coil(1.186, .113, .029, .009, 4.0), k=.007), SCARF, 2300, (-.24, 1.04, -.24), (.24, 1.27, .24), .0074, sym=False)
    knot = np.array([-.088 * k, 1.140, -.118 * k]); w.put(union(ball(knot, (.040, .036, .030)), tube([knot + [.022, .026, -.012], knot + [0, .004, -.030], knot + [-.018, -.026, -.014]], .011), k=.008), SCARF, 420, [knot], .07, h=.0068, weigh=chest_w)
    spec = ((-1, .60 if m else .44, 0.), (1, .46 if m else .36, 1.6))
    def tail(p, s, L, q, lo=0., hi=1., grow_=0.):
        y = p[:, 1]; t = np.clip((1.125 - y) / L, 0, 1); cx = -.088 * k + (s * (.030 + .060 * t) + .050 * t) + .012 * np.sin(t * 7 + q); half_ = .028 + .024 * t
        z = -.150 - .105 * np.sqrt(t) - .012 * np.cos((p[:, 0] - cx) * 95 + q) * t; d = np.abs(p[:, 2] - z) * .80 - .0095 - grow_
        return smax2(smax2(d, np.abs(p[:, 0] - cx) - half_ - grow_ * .6, .008), smax2(y - 1.125 + L * lo, 1.125 - L * hi - y, .008), .008)
    B = ((-.26, .44, -.42), (.16, 1.17, -.08)); w.add(lambda p: np.minimum(*[tail(p, *c) for c in spec]), SCARF, 1700, *B, .0076, sym=False, weigh=cape_weights)
    w.add(lambda p: np.minimum.reduce([tail(p, *c, lo_, hi_, .0065) for c in spec for lo_, hi_ in ((.80, .84), (.88, .92))]), THREAD, 700, *B, .0062, sym=False, weigh=cape_weights)
    def fringe(p):  # พู่ปลายผ้า ต่อจากชายลงไป
        return np.minimum.reduce([smax2(tail(np.stack([p[:, 0], np.maximum(p[:, 1], 1.125 - L * .985), p[:, 2]], 1), s, L, q), smax2(1.125 - L - .034 - p[:, 1], p[:, 1] - 1.125 + L * .97, .004), .004) + .0055 * (np.cos(p[:, 0] * 420) + .2) * (p[:, 1] < 1.125 - L * .985) for s, L, q in spec])
    w.add(fringe, SCARF, 700, *B, .0058, sym=False, weigh=cape_weights)
    if not m:  # โบว์หลังแทนปมเล็ก
        c = knot + [.012, .0, -.026]; w.put(union(*[ball(c + [s * .050, .016, -.004], (.048, .030, .017), ) for s in (-1, 1)], ball(c, (.018, .022, .021)), k=.010), SCARF, 620, [c], .12, h=.0068, weigh=chest_w)

def body_leather(w, sex):
    m = sex == 'm'; k = 1 if m else .9
    w.add(shirt(sex, .016, None, .600, (.110, .080, .14), .0), SHIRT, 2500)
    coat = vest(sex, .032, .590, vee(.86, 1.12, .075, .010), arm=-.015); w.add(coat, TAN, 2600); g = coat.outer
    # แผ่นรัดเอวหนังเข้มทับอีกชั้น ขอบบนโค้ง
    peak = lambda u: (.800 + .050 * np.cos(np.clip(np.abs(u) / .11, 0, np.pi))) if m else (.835 + .035 * np.cos(np.clip(np.abs(u) / .055, 0, np.pi)))
    cor = lambda u, y: np.maximum(np.maximum(y - peak(u), .655 - y), .016 - np.abs(u)); w.add(art(g, cor, .0110, -.012, k=.006), STRAP, 1500, (-.32, .62, -.30), (.32, .92, .32), .0072)
    az = np.linspace(7, 173, 46); far = np.array([np.hypot(*around(g, a, .8)[0][[0, 2]]) for a in az]); u = np.radians(az) * far
    top = np.array([around(g, a, peak(np.array([q]))[0] - .013, .0118)[0] for a, q in zip(az, u)]); w.put(dashes(top, .0044, .015, .012), THREAD, 900, top, .02, True, h=.0050)
    w.put(union(*[tube([around(g, 5.5, y - .009, .014)[0], around(g, 0, y, .017)[0] * [0, 1, 1], around(g, -5.5, y + .009, .014)[0]], .0058) for y in np.linspace(.690, .810, 5)], *[tube([around(g, -5.5, y - .009, .014)[0], around(g, 0, y, .017)[0] * [0, 1, 1], around(g, 5.5, y + .009, .014)[0]], .0058) for y in np.linspace(.690, .810, 5)]), THREAD, 700, [[-.05, .66, .14], [.05, .84, .24]], .03, h=.0052)
    for az0 in (14, 166):  # แนวตาไก่ข้างเชือก และตะเข็บหลัง
        e = np.array([around(g, az0, y, .012)[0] for y in np.linspace(.690, .810, 5)]); w.put(dots(e, .0080, .7), BRASS, 260, e, .02, True, h=.0050)
    lap = np.array([front(g, .010 + .075 * np.clip((y - .86) / .26, 0, 1.6) + .015, y) + [0, 0, .001] for y in np.linspace(.862, 1.010, 9)]); w.put(dashes(lap, .0044, .014, .012), THREAD, 300, lap, .02, True, h=.0050)
    seam = np.array([around(g, 180, y, .001)[0] for y in np.linspace(.87, 1.06, 10)]) + [.012, 0, 0]; w.put(dashes(seam, .0044, .014, .012), THREAD, 300, seam, .02, True, h=.0050)
    return coat

def tails(w, sex):
    """ชายเสื้อหลังผ่ากลาง ด้านในเป็นสีผ้าพันคอ"""
    m = sex == 'm'; rows = [(.690, WAIST[sex] + .028, .154), (.58, .246, .188), (.45, .276, .226), (.30, .305, .262)] if m else [(.690, WAIST[sex] + .028, .150), (.60, .244, .182), (.50, .284, .224), (.38, .318, .262)]
    t = hollow(skirt(rows, 7, .022, sex=sex)); lo = rows[-1][0]; open_deg = 98 if m else 72
    ang = lambda p: np.abs(np.degrees(np.arctan2(p[:, 0], p[:, 2]))); hyp = lambda p: np.hypot(p[:, 0], p[:, 2])
    edge_ = lambda p: np.maximum(open_deg + 10 * ease(.62, lo, p[:, 1]) - ang(p), ang(p) - (179 - 13 * ease(.60, lo, p[:, 1]))) * np.pi / 180 * hyp(p)
    hem = (lambda p: lo + .13 * np.clip((150 - ang(p)) / 60, 0, 1) - p[:, 1]) if m else (lambda p: lo + .0022 * np.abs(ang(p) - 128) - p[:, 1])
    f = cut(t, edge_, hem); f.outer = t.outer; f.thick = t.thick
    inside = lambda v, n: np.where(n[:, 0] * v[:, 0] + n[:, 2] * v[:, 2] < 0, SCARF, DEEP); w.add(f, inside, 2500, weigh=skirt_weights())
    rim_ = lambda p: np.maximum(np.maximum(edge_(p), hem(p)) - .004, -.016 - np.maximum(edge_(p), hem(p)))
    w.add(hollow(cut(shell(t.outer, -2 * t.thick - .006, .0068), rim_, below(.655), k=.006)), BRASS, 1700, (-.40, lo - .04, -.36), (.40, .70, .30), .0068, weigh=skirt_weights())
    return t

def gear(w, sex, coat, t):
    """เข็มขัดไขว้ กระเป๋า ขวดยา สายสะพายกับมีดซัด"""
    g = coat.outer; belt = grow(trunk(sex), .056); w.add(cut(shell(trunk(sex), .0, .056), below(.668), above(.618), k=.010), INK, 1200)
    c = front(belt, 0, .643) + [0, 0, .006]; w.put(place(buckle(.030, .026, .0078), c, (1, 0, 0), UP), BRASS, 380, [c], .05, h=.0056)
    loops = [np.array([around(belt, a, y, -.002)[0] for y in (.612, .643, .674)]) for a in (28, 70, 140)]; w.put(union(*[tube(q, .0100) for q in loops]), TAN, 460, np.vstack(loops), .03, True, h=.0062)
    for az, y, size, slot in ((-40, .600, (.036, .036, .022), TAN), (152, .610, (.034, .034, .022), TAN), (-152, .610, (.040, .034, .022), STRAP)):
        at = around(belt, az, y, .018)[0]; a = np.radians(az); M = H.frame(at, [np.cos(a), 0, -np.sin(a)], UP)
        for f, s, n in zip(pouch(*size), (slot, STRAP if slot == TAN else TAN, BRASS), (460, 380, 80)): w.put(moved(f, M), s, n, [at], .085, h=.0062, rigid='hips')
    at = around(belt, 38, .598, .016)[0]; w.put(union(ball(at, (.023, .028, .021)), cone(at + [0, .02, 0], at + [0, .044, 0], .010, .010), k=.008), GEM, 260, [at], .05, h=.006, rigid='hips'); w.put(union(cone(at + [0, .046, 0], at + [0, .054, 0], .012, .012), tube([at + [-.020, .010, .0], at + [0, .014, .023], at + [.020, .010, .0]], .0062)), STRAP, 200, [at], .06, h=.0056, rigid='hips')
    slope, drop = -.98, .872; only = (above(.665), below(1.125), sleeve(sex, -.022)); strap = sash(g, slope, drop, .024, .0205, *only); w.add(strap, STRAP, 1300, (-.36, .62, -.30), (.36, 1.16, .32), .0070, sym=False)
    for b, xs in ((False, np.linspace(-.135, .165, 26)), (True, np.linspace(-.150, .160, 26))):
        for off in (-.023, .023):
            q = sash_pts(g, slope, drop, xs, off, .0215 if b else .0215, b); q = q[(q[:, 1] > .69) & (q[:, 1] < (1.02 if not b else 1.06))]; w.put(dashes(q, .0042, .013, .012), THREAD, 380, q, .02, h=.0048)
    knives, hold, wraps = [], [], []; axis = np.array([.70, .70, 0]) / np.hypot(.7, .7)
    for x in (-.078, -.012, .054):  # มีดซัดเสียบเรียงบนสาย ด้ามชี้ขึ้น
        o = sash_pts(g, slope, drop, [x], 0, .030)[0]; tip = front(g, *(o - axis * .070)[:2]) + [0, 0, .024]; top = o + axis * .052 + [0, 0, .010]
        knives += [cone(o, tip, .0165, .0045), rim_ring(top + axis * .013, .0135)]; wraps.append(cone(o + axis * .014, top, .0125, .0130)); hold.append(near(box(o + [0, 0, .001], (.030, .015, .0155), .008, np.stack([axis, np.cross(Z, axis), Z], 1)), [o], .04))
    pts = np.vstack([sash_pts(g, slope, drop, [-.08, .06], 0, .03)]); w.put(union(*knives), STEEL, 1000, pts, .10, h=.0052, sym=False); w.put(union(*wraps), SCARF, 380, pts, .08, h=.0052); w.put(union(*hold), TAN, 520, pts, .05, h=.0058)
    q = sash_pts(g, slope, drop, [-.02], 0, .0235, True)[0]; w.put(place(buckle(.024, .028, .0070), q, axis * [1, -1, 1], np.array([.7, .7, 0])), BRASS, 360, [q], .05, h=.0056)
def rim_ring(c, r): return tube([c + np.array([np.cos(a), np.sin(a), 0]) * r for a in np.linspace(0, 6.283, 11)[:-1]], .0046, closed=True)

def arms(w, sex):
    m = sex == 'm'; w.ratio = .7; gloves(w, sex, INK); w.ratio = 1.
    a, b = UPPER + .050, ARM_LEN - .022; arm = on_arm(sex, .029, a, b); w.add(arm, TAN, 1200); area = [at_arm(a) - .10, at_arm(b) + .10]
    w.add(union(cuff(arm, a - .002, a + .020, .008), cuff(arm, b - .020, b + .002, .008)), STRAP, 1100, h=.0070)
    w.put(union(*[cut(shell(H.arm(sex), .016, .0435), lambda p, t=t: np.abs((p - SHOULDER) @ D - t) - .0100, k=.005) for t in (a + .050, a + .092, a + .134)]), INK, 1000, area, .02, True, h=.0062)
    w.put(union(*[place(buckle(.015, .0125, .0055, False), arm_pt(sex, 52, t, .0465)[0], D, np.cross(arm_pt(sex, 52, t, .0465)[0] - at_arm(t), D)) for t in (a + .050, a + .092, a + .134)]), BRASS, 480, area, .02, True, h=.0050)
    w.put(cut(shell(H.arm(sex), .014, lambda p: .0480 + .005 * np.exp(-(((p - SHOULDER) @ Z) / .010) ** 2)), lambda p: np.abs((p - SHOULDER) @ D - (a + b) / 2) - .074, lambda p: np.abs(p[:, 2]) - .024, lambda p: -((p - SHOULDER) @ BACKHAND), k=.008), STEEL, 620, area, .02, True, h=.0062)
    st = np.vstack([arm_pt(sex, 170, np.linspace(a + .03, b - .03, 12), .0295)]); w.put(dashes(st, .0044, .014, .011), THREAD, 300, st, .02, True, h=.0050)
    along = lambda p: (p - SHOULDER) @ D; coil = lambda p: np.abs(np.cos(np.pi * along(p) / .036 + np.arctan2((p - SHOULDER) @ Z, (p - SHOULDER) @ BACKHAND) / 2))  # ผ้าพันศอกเป็นปลอกผืนเดียวที่มีร่องเกลียว คลุมรอยพับแขนเสื้อ
    w.put(cut(shell(H.arm(sex), .004, lambda p: .0285 - .0095 * np.exp(-(coil(p) / .30) ** 2)), lambda p: along(p) - UPPER - .056, lambda p: UPPER - .078 - along(p), k=.008), WRAP, 1500, [at_arm(UPPER - .08), at_arm(UPPER + .06)], .11, True, h=.0070)
    if m:  # บ่าหนังข้างซ้ายข้างเดียว สามแผ่น
        area = [at_arm(-.03) - .12, at_arm(.20) + .12]
        for i, (t0, t1) in enumerate(((.112, .176), (.058, .128))):
            w.put(lame(sex, t0, t1, .034 + .008 * i, .010, 96), (TAN, STRAP)[i], 800, area, .02, h=.0070, rigid='shoulderhalfl'); edge_ = arm_pt(sex, np.linspace(-84, 84, 17), t1 - .004, .0455 + .008 * i); w.put(dashes(edge_, .0044, .015, .012), THREAD, 300, edge_, .02, h=.0050, rigid='shoulderhalfl')
        one = lambda f: cut(f, lambda p: -p[:, 0]); size, at = (.112, .086, .122), np.array((.030, .032, 0)); c = SHOULDER + at; L = dict(rigid='shoulderhalfl', sym=False)  # โดมหนังตันจากด้านล่าง ยกแขนแล้วไม่เห็นข้างในกลวง
        w.add(one(pauldron(size, tuple(at))), TAN, 1100, (.10, .85, -.20), (.50, 1.25, .20), .0074, **L); w.add(one(pauldron(size, tuple(at), rim=True)), STRAP, 800, (.10, .85, -.20), (.50, 1.25, .20), .0068, **L)
        q = c + np.array([[.42, .72, z] for z in (-.62, 0, .62)]) / np.linalg.norm([[.42, .72, z] for z in (-.62, 0, .62)], axis=1)[:, None] * 1.0 * np.array(size) * 1.02; w.put(dots(q, .0120), BRASS, 220, q, .03, h=.0055, **L)
        q = np.array([ray(ball(c, np.array(size) + .0015), c, np.array([[.45 * .42 + .89 * np.cos(t), .89 * .42 - .45 * np.cos(t), np.sin(t)]]))[0] for t in np.linspace(-1.9, 1.9, 24)]); w.put(dashes(q, .0044, .015, .012), THREAD, 340, q, .02, h=.0050, **L)

def legs(w, sex):
    m = sex == 'm'; leg = H.leg(sex); k = H.KNEE[1]
    p_ = pants(sex, .018, .62, .0, .0); w.add(p_, DEEP, 2500, weigh=crotch_w(sex)); top = .055 if m else .110
    y1, y2 = .347, .283; box_ = [leg_at(sex, .24) - [.0, 0, .0], leg_at(sex, .44)]
    w.put(union(*[cut(shell(p_.outer, -.016, .0165), below(y + .013), above(y - .013), lambda p: .014 - np.abs(p[:, 0]), k=.004) for y in (y1, y2)]), STRAP, 2000, box_, .17, True, h=.0066)
    c = lambda y, r: leg_pt(sex, 82, y, r)[0]; a, b = c(.405, .046), c(.225, .046); ax = (b - a) / np.linalg.norm(b - a); R = H.frame(a, ax, np.cross(Z, ax))[:3, :3]
    w.put(union(box((a + b) / 2, (.094, .0135, .027), .011, R), k=0), TAN, 460, [a, b], .05, True, h=.0066, rigid=SHEATH); w.put(union(*[box(a + (b - a) * t, (h, .018, .031), .009, R) for t, h in ((.04, .012), (.93, .017))]), INK, 420, [a, b], .05, True, h=.0062, rigid=SHEATH)
    w.put(union(cone(a - ax * .012, a - ax * .070, .0115, .0125), k=0), INK, 200, [a, a - ax * .07], .03, True, h=.0060, rigid=SHEATH); w.put(union(box(a - ax * .010, (.0075, .012, .030), .006, R), ball(a - ax * .082, .0155), k=0), BRASS, 260, [a, a - ax * .08], .05, True, h=.0060, rigid=SHEATH)
    w.put(union(*[place(buckle(.014, .015, .0055, False), ray(p_.outer, leg_at(sex, y), [[.31, 0, .95]])[0] + [.005, 0, .0200], (.95, 0, -.31), UP) for y in (y1, y2)]), BRASS, 360, box_, .17, True, h=.0050)
    # เข่าหนังบุนวมเดินด้ายกากบาท
    kc = front(leg, .160, k) + [0, 0, .010]; pad = cut(shell(leg, .004, .036), lambda p: np.hypot((p[:, 0] - .160) / .050, (p[:, 1] - k) / .056) * .05 - .05, lambda p: -p[:, 2], k=.012)
    if m: w.put(pad, TAN, 480, [kc], .09, True, h=.0070); q = np.array([ray(lambda p: leg(p) - .0385, (.160, k + .034 * np.cos(t), 0), np.array([[np.sin(t) * .20, 0, 1.]]))[0] for t in np.linspace(0, 2 * np.pi, 22)]); w.put(dashes(q, .0044, .013, .011), THREAD, 320, q, .03, True, h=.0050)
    w.ratio = .72; boots(w, sex, INK, STRAP, top, None, .030); w.ratio = 1.
    fold = band(mirror(leg), .050, top - .022, top + .030, .010); w.add(fold, TAN, 1000, (-.36, top - .07, -.22), (.36, top + .08, .22), .0076)
    s = np.linspace(0, 1, 64); n = 3.5 if m else 4.5; lo = -.105; w.put(union(*[tube(leg_pt(sex, q * s * 360 * n + (0 if q > 0 else 180), lo + (top - .045 - lo) * s, .034), .0105) for q in (1, -1)]), WRAP, 2000, [leg_at(sex, lo), leg_at(sex, top)], .13, True, h=.0070)
    y = top + .004; w.put(place(buckle(.016, .015, .0058, False), leg_pt(sex, 90, y, .052)[0], (0, 0, -1), UP), BRASS, 200, [leg_pt(sex, 90, y, .05)[0]], .04, True, h=.0050)
    foot = last(sex); f0 = H.FLOOR; w.add(cut(shell(foot, .010, .0415), lambda p: .112 - p[:, 2] - .35 * (p[:, 1] - f0), above(f0 + .034), k=.008), TAN, 620, (-.34, f0, .0), (.34, f0 + .2, .34), .0070); w.add(cut(shell(foot, .010, .0400), lambda p: np.abs(p[:, 2] - .030 + .4 * (p[:, 1] - f0 - .1)) - .014, above(f0 + .034), k=.006), STRAP, 620, (-.34, f0, -.12), (.34, f0 + .26, .20), .0068)
    b_ = ray(lambda p: foot(p) - .043, (.168, f0 + .075, .035), np.array([[1., .55, 0]]), .3)[0]; w.put(place(buckle(.013, .014, .0055, False), b_, (0, 0, -1), np.array([-.5, .85, 0])), BRASS, 200, [b_], .04, True, h=.0050)

def dagger(sex):
    w = Kit('dagger', sex, *TONES); w.budget = .83 if sex == 'm' else .85; coat = body_leather(w, sex); t = tails(w, sex); gear(w, sex, coat, t); joint(w, sex, SHIRT, .088); seat(w, sex, DEEP); arms(w, sex); legs(w, sex); scarf(w, sex, coat.outer); return w
