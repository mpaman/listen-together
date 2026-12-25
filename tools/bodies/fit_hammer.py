"""ชุดค้อน: นักรบหนัก คอขนฟูหลายชั้น หนังตอกหมุด เกราะไหล่แกะลาย เข็มขัดโซ่ห้อยเขี้ยว กระโปรงหนังทับผ้าลายตาราง และบูตขนรัดเชือก
ชายมีหนังขนคลุมหลังยาวกับเขาบนบ่า หญิงมีผ้าขนไหล่สั้น กระโปรงบานกว่า และหมุดกลมบนบ่า"""
from melee_kit import *
from armor import pauldron, chest_w

MAIN, LEATHER, FUR, STEEL, GOLD, DEEP, DARK, IRON, BONE, THREAD, PELT, GEM, PELT2 = range(13)
TONES = [tone('#bb5a2c', 'cloth', 0, 'main', 'plaid', '#6e3219', .078, .20), tone('#7d4f33', 'leather'), tone('#f1e4ca', 'knit'), tone('#b9c1ce', 'steel'), tone('#e0a743', 'gold'), tone('#6b5545', 'cloth', 0, 'deep'), tone('#402b22', 'leather'),
         tone('#6a7488', 'steel'), tone('#f7ebcf', 'plastic'), tone('#dcbd8c', 'cloth'), tone('#b9926a', 'knit'), tone('#4fc3dd', 'gem', .3), tone('#a27d58', 'knit')]

def collar(w, sex, coat):
    """ปลอกคอขนสามแถว ปลายขนชี้ออกและตก · ทรงใหญ่ขึ้นแต่ต่ำกว่าคาง"""
    m = sex == 'm'; k = 1 if m else .9; rng = np.random.default_rng(5); rows = []
    core = tube([(.148 * k * np.sin(a), 1.128 + .006 * np.cos(2 * a), .128 * k * np.cos(a) - .010) for a in np.linspace(0, 2 * np.pi, 25)[:-1]], .046, closed=True)
    for y, rx, rz, n, down, L, r in ((1.160, .128, .112, 17, .10, .050, .024), (1.130, .168, .146, 22, .55, .062, .026), (1.095, .182, .150, 24, 1.10, .068, .025)):
        for i in range(n):
            a = 2 * np.pi * (i + .5 * (n % 2) + rng.uniform(-.18, .18)) / n; d = np.array([np.sin(a), 0, np.cos(a)]); o = np.array([rx * k * d[0], y + rng.uniform(-.006, .006), rz * k * d[2] - .010 - .030 * (d[2] < 0) * -d[2]]); q = d * np.cos(down) - UP * np.sin(down); rows.append((o, o + q / np.linalg.norm(q) * L * rng.uniform(.85, 1.2), r * rng.uniform(.9, 1.1)))
    w.add(union(core, tufts(rows, .013), k=.016), FUR, 4200, (-.32, .95, -.30), (.32, 1.25, .30), .0076, sym=False)
    c = front(coat, 0, 1.030) + [0, 0, .022]; w.put(union(ball(c, (.034, .034, .015)), k=0), GOLD, 300, [c], .05, h=.0060, weigh=chest_w); w.put(ball(c + [0, 0, .012], (.019, .019, .012)), GEM, 160, [c], .04, h=.0050, weigh=chest_w)
    ch = np.array([c + [s * x, y, z] for s, x, y, z in ((-1, .098, .040, -.040), (-1, .070, .012, -.020), (-1, .034, .0, -.002))]); w.put(union(*[links(ch * [s, 1, 1], .0140, .0052, .0200) for s in (1, -1)]), IRON, 620, np.vstack([ch, ch * [-1, 1, 1]]), .03, h=.0050, weigh=chest_w)

def back_pelt(w, sex, coat):
    """หนังขนคลุมหลัง ติดเป็นเนื้อเดียวกับบ่าใต้ปลอกคอ ชายเป็นแฉกขน"""
    m = sex == 'm'; cape, _ = cloak(coat, bottom=.36 if m else .70, w0=.170, w1=.285 if m else .235, thick=.0135, folds=20, mantle=.020, x_max=.200, top=1.06, neck=(.170, .150, .200))
    def lock_(x, y):  # ปอยขนปลายแหลมเหลื่อมกันทีละคอลัมน์ ไม่เรียงเป็นแถวตรงแบบกระเบื้อง 0 = ปลายปอย 1 = โคน
        col = np.floor(x / .046 + .3 * np.sin(y * 9)); q = np.abs(x / .046 + .3 * np.sin(y * 9) - col - .5) * 2; r = y / .100 + .5 * (col % 2) + .22 * np.sin(col * 12.9); f = r - np.floor(r); return np.clip(f - .48 * q ** 1.7 + .10, 0, 1)
    def shaggy(p):
        x, y = p[:, 0], p[:, 1]; return cape(p) - .0150 * (1 - lock_(x, y)) ** 1.2 * ease(1.06, .98, y)  # ช่วงบ่าไม่ปั้นปอย ขอบผ้าจะได้ไม่เป็นหนามข้างคอ
    fur_ = lambda v, n: np.where((n[:, 2] > 0) & (v[:, 1] < 1.0) & (v[:, 2] < -.10), DEEP, np.where(lock_(v[:, 0], v[:, 1]) > .70, PELT2, PELT)); w.add(shaggy, fur_, 4600, (-.36, (.30 if m else .62), -.46), (.36, 1.24, .12), .0080, weigh=cape_weights)

def vest_art(w, sex, coat):
    g = coat.outer; m = sex == 'm'
    for s in (-1, 1):
        w.add(cut(shell(g, -.012, .0125), lambda p, s=s: np.abs((p[:, 0] * .74 * s + (p[:, 1] - .84) * .67)) - .024, above(.68), below(1.06), k=.008), DARK, 1000, (-.34, .64, -.30), (.34, 1.10, .32), .0072, sym=False)
        for f, sg in ((front, 1), (back, -1)):
            xs = np.linspace(-.17, .17, 9); q = np.array([f(g, x, .84 - s * x * 1.104) + [0, 0, .0125 * sg] for x in xs if abs(x) > .05]); w.put(dots(q, .0095, .8), IRON, 380, q, .02, h=.0052)
    for sg, f in ((1, front), (-1, back)):  # ห่วงกลางอกแกะปมเชือก ด้านหลังเป็นห่วงเหล็กเรียบ
        c = f(g, 0, .840) + [0, 0, .016 * sg]; w.put(union(ball(c, (.050, .050, .015)), k=0), GOLD if sg > 0 else IRON, 420, [c], .07, h=.0062)
        w.put(tube([c + [np.cos(a) * .046, np.sin(a) * .046, .003 * sg] for a in np.linspace(0, 6.283, 21)[:-1]], .0085, closed=True), IRON if sg > 0 else DARK, 380, [c], .07, h=.0056)
        if sg > 0: w.put(union(*[tube([c + [np.cos(a + q) * .030 * r, np.sin(a + q) * .030 * r, .0155] for a, r in ((0, 1), (.7, .55), (1.4, .25))], .0062) for q in np.radians((90, 210, 330))], ball(c + [0, 0, .015], .011)), DARK, 420, [c], .06, h=.0048)
    e = np.vstack([[around(g, a, .905, .0015)[0], around(g, a, .872, .0015)[0], around(g, a, .775, .0015)[0], around(g, a, .742, .0015)[0]] for a in (62, 118)]); w.put(dots(e, .0095, .9), IRON, 300, e, .02, True, h=.0052)
    seam = np.vstack([around(g, 88, y, .001) for y in np.linspace(.73, .93, 12)]); w.put(union(*[tube([p_ + [0, .008, .011], p_ + [.0035, 0, 0], p_ + [0, -.008, -.011]], .0046) for p_ in seam[::2]], *[tube([p_ + [0, .008, -.011], p_ + [.0035, 0, 0], p_ + [0, -.008, .011]], .0046) for p_ in seam[::2]]), THREAD, 460, seam, .03, True, h=.0050)

def shoulders(w, sex):
    m = sex == 'm'; s = 1 if m else .90; size = np.array((.128, .102, .134)) * s; at = np.array((.040, .034, 0)); c = SHOULDER + at
    n = np.array([.45, .89, 0]) / np.hypot(.45, .89); e = np.array([n[1], -n[0], 0]); J = dict(rigid='shoulderhalf')
    def dome(tilt, turn, out=.0025):
        a, b = np.radians(tilt), np.radians(turn); q = np.cos(a) * n + np.sin(a) * (np.cos(b) * e + np.sin(b) * Z); return c + q / np.linalg.norm(q / size) + q * out
    w.add(pauldron(tuple(size), tuple(at)), STEEL, 1500, **J); w.add(pauldron(tuple(size), tuple(at), rim=True), GOLD, 900, h=.007, **J); area = [c - size, c + size]
    # ลายปมวนด้านนอกบ่า กับเส้นล้อม
    swirl = [tube([dome(46 + 17 * r * np.cos(a + q), 17 * r * np.sin(a + q) * 1.3) for a, r in zip(np.linspace(0, 4.6, 12), np.linspace(1.15, .10, 12))], .0078) for q in np.radians((0, 180))]
    w.put(union(*swirl, *[tube([dome(66, b) for b in np.linspace(k0, k0 + 62, 8)], .0075) for k0 in (-112, 50)]), DARK, 1700, area, .02, True, h=.0052, **J)
    w.put(dots([dome(77, b, .003) for b in (-125, -88, -50, -16, 16, 50, 88, 125)], .0105), GOLD, 420, area, .03, True, h=.0055, **J)
    if m:  # เขาสามอันบนสันบ่า โคนมีปลอกเหล็ก
        horn = [(dome(t, b, -.004), dome(t, b, .030), dome(t + 4, b * .98, .066) + [.004, .012, 0], r) for t, b, r in ((26, -90, .021), (4, 0, .025), (26, 90, .021))]
        w.put(union(*[tube([a, b, d], [r, r * .74, .004]) for a, b, d, r in horn]), BONE, 640, area, .09, True, h=.0062, **J); w.put(union(*[rim_at(dome(t, b, .003), dome(t, b, .02) - dome(t, b, 0), r) for t, b, r in ((26, -90, .023), (4, 0, .027), (26, 90, .023))]), IRON, 520, area, .05, True, h=.0055, **J)
    else:
        w.put(dots([dome(t, b, .004) for t, b in ((4, 0), (28, 90), (28, -90))], .020), GOLD, 420, area, .05, True, h=.0060, **J)
    rng = np.random.default_rng(8); rows = []  # ขนโผล่ใต้เกราะ
    for a, t, L in [(a, .112, .055) for a in np.linspace(-108, 108, 12)] + [(a, .088, .050) for a in np.linspace(-98, 98, 10)]:
        o = arm_pt(sex, a, t, .030)[0]; q = o - at_arm(t); q = q / np.linalg.norm(q) * .45 + D; rows.append((o, o + q / np.linalg.norm(q) * L * rng.uniform(.85, 1.15), .021))
    w.put(tufts(rows, .012), FUR, 1300, [at_arm(.06) - .1, at_arm(.18) + .1], .04, True, h=.0074)

def rim_at(c, n, r, thick=.0062):
    n = n / np.linalg.norm(n); a = np.cross(n, Z if abs(n[2]) < .8 else UP); a /= np.linalg.norm(a); b = np.cross(n, a); return tube([c + a * np.cos(t) * r + b * np.sin(t) * r for t in np.linspace(0, 6.283, 13)[:-1]], thick, closed=True)

def kilt(w, sex):
    """ผ้าลายตารางซับในเข้ม ชายขน ทับด้วยแผ่นหนังตอกหมุดรอบเอว"""
    m = sex == 'm'; rows = [(.700, WAIST[sex] + .034, .160), (.58, .248, .190), (.42, .292, .234), (.300, .324, .266)] if m else [(.700, WAIST[sex] + .034, .156), (.58, .252, .192), (.43, .304, .244), (.29, .344, .284)]
    t = hollow(skirt(rows, 9 if m else 11, .024 if m else .030, sex=sex), 1.12); lo = rows[-1][0]; sw = skirt_weights()
    w.add(t, lambda v, n: np.where(n[:, 0] * v[:, 0] + n[:, 2] * v[:, 2] < 0, DEEP, MAIN), 3000, weigh=sw)
    w.add(hollow(furry(t.outer, lo - .034, lo + .046, .024, 26, -2 * t.thick - .008, .018)), FUR, 3000, (-.42, lo - .07, -.38), (.42, lo + .08, .38), .0078, weigh=sw)
    strips = ((26, .455), (54, .470), (82, .455), (110, .470), (138, .455), (165, .470)) if m else ((30, .500), (62, .515), (94, .500), (126, .515), (158, .500))
    for i, (az, y1) in enumerate(strips):
        shape = poly([(-.038, .69), (.038, .69), (.044, y1 + .02), (0, y1 - .020), (-.044, y1 + .02)]); at = around(t.outer, az, np.linspace(y1, .69, 4), .02)
        w.put(art(t.outer, shape, .0150 + .004 * (i % 2), -.004, az, .006), (LEATHER, DARK)[i % 2], 420, at, .07, True, h=.0072, weigh=sw)
        q = around(t.outer, [az, az - 4.5, az + 4.5, az], [y1 + .008, y1 + .050, y1 + .050, y1 + .095], .0165 + .004 * (i % 2)); w.put(dots(q, .0098), IRON if i % 2 else GOLD, 260, q, .02, True, h=.0055, weigh=sw)
    # ผ้าขนหน้ากลาง พู่สามเส้น
    y0 = .655; sp = lambda p: .030 + .010 * np.cos(p[:, 0] * 60) * ease(.6, .48, p[:, 1]) + .006 * np.cos((p[:, 1] + np.abs(p[:, 0]) * .8) * 110)
    pelt = lambda u, y: np.maximum(np.maximum(np.abs(u) - .058 - .10 * np.clip(.62 - y, 0, .08), y - y0), .455 + .9 * np.abs(np.abs(u) - .030) * (np.abs(u) > .015) - y)
    w.add(cut(shell(t.outer, -.004, sp), lambda p: pelt(turned(p), p[:, 1]), k=.010), PELT, 1100, (-.13, .40, .08), (.13, .70, .34), .0072, weigh=sw)
    tie = [around(t.outer, a, .552, .036)[0] for a in (-7, 7)]; w.put(union(*[tube([q + [0, .020, 0], q, q + [0, -.034, .002]], [.0062, .0085, .0105]) for q in tie]), DARK, 320, tie, .05, h=.0056, weigh=sw); o = around(t.outer, 0, .612, .034)[0]; w.put(union(ball(o, (.024, .024, .012)), tube([tie[0] + [0, .018, 0], o, tie[1] + [0, .018, 0]], .0060)), GOLD, 300, [o, *tie], .04, h=.0056, weigh=sw)
    return t

def belt(w, sex, t):
    tr = trunk(sex); g = grow(tr, .066); w.add(cut(shell(tr, .0, .066), below(.722), above(.640), k=.012), DARK, 1500); w.add(union(*[cut(shell(tr, .040, .0745), below(y + .0085), above(y - .0085), k=.006) for y in (.709, .653)]), LEATHER, 1500, (-.32, .60, -.28), (.32, .76, .30), .0068)
    q = around(g, [36, 58, 80, 102, 124, 146, 168], .681, .002); w.put(dots(q, .0125, 1.), IRON, 520, q, .02, True, h=.0056)
    c = front(g, 0, .681) + [0, 0, .006]; w.put(ball(c, (.062, .054, .018)), GOLD, 460, [c], .08, h=.0066); w.put(union(tube([c + [np.cos(a) * .050, np.sin(a) * .043, .013] for a in np.linspace(0, 6.283, 21)[:-1]], .0066, closed=True), *[tube([c + [s * .006, .024, .0185], c + [s * .026, .006, .017], c + [s * .008, -.024, .0185]], .0062) for s in (-1, 1)]), DARK, 560, [c], .08, h=.0050); w.put(ball(c + [0, .0, .017], (.012, .014, .010)), GEM, 100, [c], .04, h=.0050)
    sw = skirt_weights(); az = np.linspace(20, 78, 13); ch = around(t.outer, az, .640 - .055 * np.sin(np.linspace(0, np.pi, 13)), .030); w.put(links(ch, .0165, .0058, .0240), IRON, 900, ch, .03, h=.0054, sym=False, weigh=sw)
    fangs = []; caps = []
    for a, L in ((-34, .060), (-46, .082), (-58, .060)):  # เขี้ยวประดับห้อยข้างขวา
        o = around(t.outer, a, .622, .030)[0]; s = o - [0, .022, 0]; fangs.append(tube([s, s - [.004, L * .55, -.004], s - [.014, L, -.004]], [.0135, .0110, .003])); caps += [ball(s, (.0155, .012, .0155)), tube([o + [0, .035, -.006], s], .0058)]
    pts = around(t.outer, [-34, -58], .59, .03); w.put(union(*fangs), BONE, 460, pts, .10, h=.0056, weigh=sw); w.put(union(*caps), GOLD, 420, pts, .09, h=.0054, weigh=sw)
    at = around(g, 152, .640, .026)[0]; a = np.radians(152); M = H.frame(at, [np.cos(a), 0, -np.sin(a)], UP)
    for f, s, n in zip(pouch(.044, .042, .026), (LEATHER, DARK, GOLD), (560, 460, 90)): w.put(moved(f, M), s, n, [at], .095, h=.0064, rigid='hips')
    o = around(t.outer, 100, .600, .040)[0]; horn = tube([o + [0, .050, .050], o + [.012, .010, .030], o + [.018, -.025, -.012], o + [.014, -.035, -.060]], [.030, .025, .017, .006]); w.put(horn, BONE, 460, [o], .12, h=.0066, rigid='hips')  # แตรเขาสัตว์
    w.put(union(rim_at(o + [0, .050, .050], np.array([-.2, .8, .5]), .029, .0085), rim_at(o + [.012, .008, .029], np.array([-.2, .8, .6]), .025, .0066)), GOLD, 360, [o], .12, h=.0058, rigid='hips')

def arms(w, sex):
    m = sex == 'm'; w.ratio = .7; gloves(w, sex, DARK); w.ratio = 1.; a, b = UPPER + .072, ARM_LEN - .022; arm = on_arm(sex, .032, a, b); w.add(arm, LEATHER, 1200); area = [at_arm(a) - .12, at_arm(b) + .12]
    w.put(cut(shell(H.arm(sex), .014, .0455), lambda p: np.abs((p - SHOULDER) @ D - (a + b) / 2 - .012) - .060, lambda p: np.abs((p - SHOULDER) @ Z) - .042, lambda p: -((p - SHOULDER) @ BACKHAND), k=.008), STEEL, 640, area, .02, True, h=.0066)
    q = np.vstack([arm_pt(sex, z, np.linspace(a + .055, b - .030, 3), .0470) for z in (-24, 24)]); w.put(dots(q, .0095), GOLD, 300, q, .02, True, h=.0054)
    q = np.vstack([arm_pt(sex, z, np.linspace(a + .050, b - .026, 4), .0325) for z in (75, 110, -75, -110, 180)]); w.put(dots(q, .0098), IRON, 640, q, .02, True, h=.0054)
    w.add(cuff(arm, b - .018, b + .004, .008), DARK, 700, h=.0072)
    rng = np.random.default_rng(4); rows = []
    for t0, n, L, turn in ((UPPER + .050, 13, .046, 0.), (UPPER + .078, 13, .046, .5)):
        for i in range(n):
            z = 360 * (i + turn) / n; o = arm_pt(sex, z, t0, .024)[0]; d = o - at_arm(t0); d = d / np.linalg.norm(d) * .75 + D; rows.append((o, o + d / np.linalg.norm(d) * L * rng.uniform(.85, 1.15), .020))
    fluff = union(cut(shell(H.arm(sex), -.006, .034), lambda p: np.abs((p - SHOULDER) @ D - UPPER - .066) - .026, k=.012), tufts(rows, .012), k=.012); w.put(fluff, FUR, 1500, [at_arm(UPPER + .02), at_arm(UPPER + .14)], .11, True, h=.0074)

def legs(w, sex):
    m = sex == 'm'; leg = H.leg(sex); top = .060 if m else .085; pants_ = pants(sex, .014, .60, .02); w.add(pants_, DEEP, 1900, weigh=crotch_w(sex)); w.ratio = .72; boots(w, sex, LEATHER, DARK, top - .02, None, .026); w.ratio = 1.
    fuzz = furry(leg, -.088, top + .024, .057, 9, .010, .026); inner_ = fuzz; fuzz = lambda p: smax2(inner_(p), .013 - p[:, 0], .008); w.put(fuzz, FUR, 2500, [leg_at(sex, -.09), leg_at(sex, top + .02)], .19, True, h=.0080); s = np.linspace(0, 1, 40)
    w.put(union(*[tube(leg_pt(sex, q * s * 360 * 1.5 + (0 if q > 0 else 180), -.066 + (top + .056) * s, .0595), .0105) for q in (1, -1)]), DARK, 1700, [leg_at(sex, -.07), leg_at(sex, top)], .19, True, h=.0066)
    k0 = leg_pt(sex, 90, top - .006, .070)[0]; w.put(union(ball(k0, .0150), *[tube([k0, k0 + [.010, s_ * .004 - .020, s_ * .022], k0 + [.006, -.052, s_ * .026]], [.0072, .0066, .0085]) for s_ in (-1, 1)]), DARK, 340, [k0], .07, True, h=.0060)
    foot = last(sex); f0 = H.FLOOR; w.add(cut(shell(foot, .008, .0390), lambda p: .104 - p[:, 2] - .30 * (p[:, 1] - f0), above(f0 + .036), k=.008), IRON, 640, (-.34, f0, .0), (.34, f0 + .2, .34), .0070)
    w.add(cut(shell(foot, .008, .0385), lambda p: np.abs(p[:, 2] - .040 + .4 * (p[:, 1] - f0 - .1)) - .015, above(f0 + .036), k=.006), DARK, 620, (-.34, f0, -.12), (.34, f0 + .26, .20), .0068)
    q = ray(lambda p: foot(p) - .0400, (.168, f0 + .06, .07), np.array([[x, .62, 1.] for x in (-.60, 0, .60)]), .3); w.put(dots(q, .0098), GOLD, 200, q, .03, True, h=.0055)

def hammer(sex):
    w = Kit('hammer', sex, *TONES); w.budget = .745; m = sex == 'm'
    w.add(shirt(sex, .018, ARM_LEN - .10, .60, (.120, .095, .15), .0), DEEP, 2400)  # แขนยาวถึงใต้ปลอกแขน ยกแขนสุดก็ไม่มีวงแขนโล่งให้มองทะลุ
    coat = vest(sex, .034, .60, arm=-.012); w.add(coat, LEATHER, 2500); joint(w, sex, DEEP, .1080); w.put(ball(at_arm(UPPER), .060), DEEP, 300, [at_arm(UPPER)], .075, True, h=.0080, rigid='elbowhalf'); seat(w, sex, DEEP); vest_art(w, sex, coat); t = kilt(w, sex); belt(w, sex, t); back_pelt(w, sex, coat.outer); collar(w, sex, coat); shoulders(w, sex); arms(w, sex); legs(w, sex)
    return w
