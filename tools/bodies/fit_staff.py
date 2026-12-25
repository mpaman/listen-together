"""ชุดจอมเวท: เสื้อคลุมดาว ผ้าคลุมไหล่สองชั้น แถบปัก เข็มขัดห้อยหนังสือกับขวดยา"""
from ranged_kit import *

MAIN, GOLD, DEEP, CREAM, GEM, DARK, SASH, ROSE, MINT, COVER, CORK = range(11)

def book(w, g, weigh):
    """คัมภีร์ห้อยเข็มขัด: ปก สันเล่ม หน้ากระดาษ มุมทอง และสายรัด"""
    q, way = around(g, 80, .560); m = facing_out(way, -5); q = q + way * .026; put = dict(lo=q - .16, hi=q + .16, sym=False, weigh=stick(weigh, q))
    a, b, c = .052, .066, .021; slab = lambda z: box((0, 0, z), (a, b, .0055), .005)
    w.add(placed(union(slab(c), slab(-c), cone((-a, -b + .008, 0), (-a, b - .008, 0), .0225, .0225), k=.004), q, m), COVER, 700, **put, h=.0056)
    w.add(placed(box((.003, 0, 0), (a - .007, b - .007, c - .002), .004), q, m), CREAM, 260, **put, h=.0058)
    corners = [box((x, y, c + .003), (.013, .013, .006), .004) for x in (a - .009, -a + .012) for y in (b - .009, -b + .009)]
    w.add(placed(union(*corners, ball((0, 0, c + .007), (.019, .019, .006)), box((a + .002, 0, 0), (.007, .013, c + .010), .004)), q, m), GOLD, 620, **put, h=.0050)
    w.add(placed(ball((0, 0, c + .012), (.010, .010, .006)), q, m), GEM, 90, **put, h=.0045)
    w.add(placed(union(*[box((x, .062, 0), (.0085, .050, c + .009), .005) for x in (-.024, .026)]), q, m), DARK, 420, **put, h=.0056)

def potion(w, g, turn, y, r, slot, weigh, round_=True):
    """ขวดยาจุกไม้ก๊อก คอขวดรัดห่วงทอง ผูกเชือกกับเข็มขัด"""
    q, way = around(g, turn, y); m = facing_out(way, 6 if turn > -80 else -6); q = q + way * (r * .72); put = dict(lo=q - .13, hi=q + .13, sym=False, weigh=stick(weigh, q)); top = r * (1.0 if round_ else 1.35)
    shape = ball((0, 0, 0), r) if round_ else union(cone((0, -r * .55, 0), (0, r * .35, 0), r * .80, r * .62), k=0)
    w.add(placed(union(shape, cone((0, 0, 0), (0, top + .010, 0), r * .36, r * .36), k=.010), q, m), slot, 420, **put, h=.0056)
    w.add(placed(cone((0, top + .016, 0), (0, top + .028, 0), r * .30, r * .36), q, m), CORK, 120, **put, h=.0048)
    w.add(placed(union(tube([(np.cos(t) * r * .42, top + .004, np.sin(t) * r * .42) for t in np.linspace(0, 6.28, 13)[:-1]], .0055, closed=True), tube([(0, top + .004, -r * .4), (0, top + .040, -r * .5), (0, top + .075, -r * .55)], .0058)), q, m), GOLD, 300, **put, h=.0048)

def chain(a, b, sag, n, r=.0072):
    t = np.linspace(0, 1, n)[:, None]; pts = np.array(a) * (1 - t) + np.array(b) * t - np.array([0, 1, 0]) * sag * 4 * t * (1 - t); return pts, r

def staff(sex):
    man = sex == 'm'; k = 1 if man else .9
    w = wear('staff', sex, tone('#5f43b0', 'cloth', 0, 'main', 'stars', '#f3d27a', .125, .26), tone('#e8b852', 'gold'), tone('#3a2776', 'velvet', 0, 'deep'), tone('#f6eee0', 'cloth'), tone('#6fe3ff', 'gem', .55), tone('#54362b', 'leather'),
             tone('#c9b4f2', 'satin'), tone('#ff6f91', 'gem', .30), tone('#79e6a0', 'gem', .30), tone('#a5413c', 'leather'), tone('#c99b62', 'wood'))
    w.pack.meta['tones'][MAIN][4]['drape'] = 1  # แขนเสื้อบานมาก ดาวต้องคงขนาด ไม่ยืดตามปากแขน
    along = lambda p: (np.abs(p) * [1, 0, 0] + p * [0, 1, 1] - SHOULDER) @ D
    under = shirt(sex, .012, UPPER + .05, .62, (.108, .074, .13), .0); w.add(under, CREAM, 1500)
    # เสื้อคลุม แขนบาน ซับในสีอ่อน แถบปักรอบปากแขน
    flare = (.049 if man else .054)  # เกินนี้ผิวแขนใน human.py จะเริ่มใช้ค่าประมาณ แล้วเกิดเศษลอยข้างแขน
    wide = lambda p: .032 + flare * ease(UPPER + .02, ARM_LEN, along(p)) * (np.abs(p[:, 0]) > .30)
    across = lambda p: (np.abs(p) * [1, 0, 0] + p * [0, 1, 1] - SHOULDER) @ np.array(H.BACKHAND)
    # ปลายแขนกลวงจริง: ผิวในถอยตามผิวนอก มองเข้าปากแขนจึงเห็นซับใน ไม่ใช่แผ่นตันลายดาว
    bell = lambda p: ease(UPPER - .02, UPPER + .08, along(p)) * (np.abs(p[:, 0]) > .28); inside = lambda p: -.012 * (1 - bell(p)) + (wide(p) - .019) * bell(p)
    part = lambda y: .012 + .080 * np.clip((y - .86) / .24, 0, 2)
    robe = cloth(shirt_base(sex), wide, above(.62), sleeve(sex, ARM_LEN - .045), deep=inside, holes=[lambda p: np.maximum(np.abs(p[:, 0]) - part(p[:, 1]), .01 - p[:, 2]), ball(NECK, (.106, .080, .14))]); span = dict(lo=(-.95, .28, -.34), hi=(.95, 1.3, .34)); w.add(robe, MAIN, 3900, **span)
    w.add(cut(shell(shirt_base(sex), lambda p: wide(p) - .027, lambda p: wide(p) - .015), sleeve(sex, ARM_LEN - .049), mirror(lambda p: UPPER + .10 - along(p)), mirror(lambda p: -.18 - across(p)), mirror(lambda p: .30 - p[:, 0]), k=.004), SASH, 1300, **span, h=.0070)
    e = ARM_LEN; w.add(cuff(robe, e - .120, e - .046, .0075), DEEP, 1300, **span, h=.0074); w.add(union(cuff(robe, e - .131, e - .113, .012), cuff(robe, e - .060, e - .038, .012)), GOLD, 2000, **span, h=.0066)
    up = H.BACKHAND; spots = []
    for a in np.radians(np.arange(0, 360, 45)):
        way = up * np.cos(a) + np.array([0, 0, 1]) * np.sin(a); q = cast(robe.outer, H.at_arm(e - .086), way, .3); spots.append(ball(q + way * .006, (.0105, .0105, .0105)))
    w.add(mirror(union(*spots)), GOLD, 1000, **span, h=.0052)
    wrist = on_arm(sex, .017, UPPER + .10, e - .012); w.add(wrist, CREAM, 900); w.add(cuff(wrist, e - .030, e - .012, .006), GOLD, 500, h=.0066)
    # สาบหน้า: กำมะหยี่ขอบทอง
    w.add(facing(robe, part, lambda y: .036 + y * 0, .71, 1.16, .009), DEEP, 900, h=.0068); w.add(facing(robe, lambda y: part(y) + .032, lambda y: .013 + y * 0, .71, 1.16, .013), GOLD, 700, h=.0056)
    # กระโปรงเสื้อคลุม
    rows = [(.700, WAIST[sex] + .034, .158), (.58, .244, .188), (.40, .304, .240), (.18, .365, .296), (-.02, .410, .336), (-.12, .430, .350)]
    slit = lambda p: np.where(p[:, 2] > 0, .012 + (.115 if man else .15) * ease(.62, -.12, p[:, 1]) - np.abs(p[:, 0]), -1)
    gown_ = bell_skirt(rows, 8, .030, .013, sex=sex, gap=.042); sway = skirt_weights(); long_ = dict(lo=(-.54, -.18, -.47), hi=(.54, .74, .47), weigh=sway)
    w.add(cut(gown_, slit), MAIN, 6000, **long_, h=.0100); hem_ = dict(lo=(-.50, -.15, -.42), hi=(.50, -.02, .42), weigh=sway); near_slit = lambda d: lambda p: -slit(p) - d
    w.add(skirt_edge(gown_, -.128, -.040, .0065, slit), DEEP, 2200, **hem_, h=.0088); w.add(union(skirt_edge(gown_, -.137, -.114, .0115, slit), skirt_edge(gown_, -.050, -.034, .0115, slit)), GOLD, 3000, **hem_, h=.0066)
    w.add(cut(shell(gown_.outer, -.014, .008), near_slit(.034), slit, below(.655), above(-.045), k=.007), DEEP, 1300, **long_, h=.0078); w.add(cut(shell(gown_.outer, -.012, .0125), near_slit(.013), slit, below(.655), above(-.050), k=.005), GOLD, 1100, **long_, h=.0060)
    w.add(cut(motifs(gown_, -.082, 24, .026, .034, .0135), slit, above(-.118), below(-.046)), GOLD, 1300, **hem_, h=.0072)
    # กระโปรงซับในจีบ สองชั้น
    inner = bell_skirt([(.68, WAIST[sex] + .012, .134), (.58, .216, .162), (.45, .254, .194), (.20, .316, .250), (-.08, .360, .290)], 10, .014, .012, sex=sex, gap=.020); inn = dict(lo=(-.46, -.14, -.38), hi=(.46, .72, .38), weigh=sway)
    w.add(inner, CREAM, 4200, **inn, h=.0085); w.add(union(skirt_edge(inner, -.092, -.062, .010), skirt_edge(inner, .012, .032, .013)), SASH, 2100, lo=(-.40, -.11, -.33), hi=(.40, .05, .33), weigh=sway, h=.0072)
    # ผ้าคลุมไหล่สองชั้น ปกตั้ง
    wave = lambda p, r=.060: 0 if man or r > .05 else .009 * np.cos(np.arctan2(p[:, 0], p[:, 2]) * 12)  # หญิงชายหยักเฉพาะชั้นล่าง
    gape = lambda s: lambda p: np.where(p[:, 2] > 0, s * (1.115 - p[:, 1]) - np.abs(p[:, 0]), -1)
    def tier(r, low, arm, open_, slot, trim, n, top=1.25):
        g = cloth(shirt_base(sex), lambda p: r + .024 * ease(1.10, low, p[:, 1]), lambda p: low + wave(p, r) - p[:, 1], sleeve(sex, arm), below(top), gape(open_), holes=[ball(NECK, (.105, .080, .14))]); box_ = dict(lo=(-.54, low - .06, -.36), hi=(.54, 1.32, .36))
        w.add(g, slot, n, **box_); keep_ = [gape(open_), sleeve(sex, arm + .001), lambda p: low - .001 + wave(p, r) - p[:, 1], below(1.25)]
        lip = lambda p: np.minimum(np.minimum(p[:, 1] - low - wave(p, r) - .018, -sleeve(sex, arm - .018)(p)), np.where(p[:, 2] > 0, -gape(open_)(p) - .013, 1))
        w.add(cut(shell(g.outer, -.013, .009), lip, *keep_, lambda p: np.linalg.norm(p - NECK, axis=1) * -1 + .155, k=.007), trim, 1700, **box_, h=.0062); return g
    tier(.044, .940, .165, .62, CREAM, GOLD, 2300, 1.085); cap = tier(.060, 1.012, .100, .42, DEEP, GOLD, 2100)
    w.add(neck_stand(sex, .021, 1.176, .040, .120), DEEP, 700, (-.25, 1.0, -.25), (.25, 1.35, .25)); w.add(neck_stand(sex, .0110, 1.197, .042, .121), GOLD, 420, (-.25, 1.0, -.25), (.25, 1.35, .25), .0058)
    # เข็มกลัดอัญมณีปีกทอง โซ่ และดาวหลัง
    c = on(cap, 0, 1.080, .016); w.add(union(ball(c, (.034, .038, .015)), mirror(tube([c + [.026, .010, -.004], c + [.060, .022, -.006], c + [.082, .004, -.012]], [.012, .010, .004])), mirror(tube([c + [.022, -.018, -.002], c + [.048, -.022, -.004]], [.010, .004])), cone(c + [0, -.034, 0], c + [0, -.066, .004], .010, .004), k=.006), GOLD, 820, h=.0056)
    w.add(ball(c + [0, 0, .012], (.023, .027, .015)), GEM, 220, h=.0050)
    s0 = cast(cap.outer, (.150 * k, 1.05, 0), (0, 0, 1), .4) + [0, 0, .006]; pts, r = chain(c + [.030, -.020, 0], s0, .030, 11); pts = np.array([cast(cap.outer, (x, y, 0), (0, 0, 1), .4) + [0, 0, .005] for x, y, _ in pts])
    w.add(mirror(union(*[ball(q, r) for q in pts], ball(s0, (.017, .017, .010)))), GOLD, 1100, h=.0050)
    b0 = cast(cap.outer, (0, 1.075, 0), (0, 0, -1), .5); star = lambda p: (np.hypot(p[:, 0], p[:, 1] - 1.075) - .030 * (1 + .42 * np.cos(5 * np.arctan2(p[:, 0], p[:, 1] - 1.075)))) * .6
    w.add(cut(star, lambda p: np.abs(p[:, 2] - b0[2]) - .011, k=.005), GOLD, 420, h=.0052)
    # สายคาดเอวผ้า เข็มขัดหนัง หัวเข็มขัดจันทร์เสี้ยว
    body_ = trunk(sex); w.add(band(body_, .060, .632, .722, .0), SASH, 1300, h=.0080); w.add(band(body_, .070, .660, .698, .03), DARK, 1100, h=.0072); f = front(grow(body_, .070), 0, .679) + [0, 0, .004]
    w.add(union(minus(ball(f, (.038, .038, .012)), ball(f + [.014, .010, 0], (.026, .026, .05)), k=.004), *[ball(cast(grow(body_, .070), (0, .679, 0), (np.sin(np.radians(a)), 0, np.cos(np.radians(a)))), .0085) for a in (24, 36, 48, -24, -36, -48, 130, 150, 210, 230)]), GOLD, 780, sym=False, h=.0052); w.add(ball(f + [.014, .008, .006], (.0145, .0145, .010)), GEM, 160, sym=False, h=.0046)
    tail = dict(sym=False, **long_)
    for turn, lo in ((-34, .33), (173, .20), (190, .27)): w.add(strip(gown_, turn, .030, lo, .66, .011), SASH, 520, **tail, h=.0076); w.add(union(strip(gown_, turn, .032, lo - .004, lo + .018, .015), strip(gown_, turn, .032, lo + .030, lo + .038, .014)), GOLD, 420, **tail, h=.0062)
    knot, way = around(grow(body_, .062), 181, .672); lay = dict(sym=False, rigid='hips', lo=knot - .16, hi=knot + .16)
    if man:  # ม้วนคาถาเหน็บหลัง
        w.add(union(cone(knot + [-.085, -.010, -.020], knot + [.085, .014, -.020], .024, .024)), CREAM, 420, **lay, h=.0062); w.add(union(*[cone(knot + [x, x * .14 + .002, -.020], knot + [x + .012, x * .14 + .004, -.020], .029, .029) for x in (-.100, .088)], cone(knot + [-.010, 0, -.020], knot + [.010, .003, -.020], .0275, .0275)), GOLD, 520, **lay, h=.0056)
    else:  # โบใหญ่หลังเอว
        loop = lambda s: tube([knot + [0, 0, -.012], knot + [s * .050, .034, -.028], knot + [s * .098, .026, -.020], knot + [s * .086, -.022, -.018], knot + [0, 0, -.012]], [.012, .019, .017, .015, .012], flat=1.0)
        w.add(union(loop(1), loop(-1), ball(knot + [0, 0, -.018], (.022, .024, .018)), k=.008), SASH, 900, **lay, h=.0064)
    # ของห้อยเข็มขัด
    hang = union(gown_.outer, grow(body_, .070)); book(w, hang, sway); potion(w, hang, -62, .585, .033, ROSE, sway); potion(w, hang, -92, .580, .034, MINT, sway, False)
    q, way = around(hang, 36, .600); q = q + way * .012; m = facing_out(way); gem_ = dict(sym=False, weigh=stick(sway, q), lo=q - .12, hi=q + .12); five = lambda p: smax2((np.hypot(p[:, 0], p[:, 1]) - .022 * (1 + .40 * np.cos(5 * np.arctan2(p[:, 0], p[:, 1])))) * .6, np.abs(p[:, 2]) - .008, .004)
    w.add(placed(union(five, tube([(0, .02, 0), (0, .068, -.004)], .005)), q, m), GOLD, 300, **gem_, h=.0048); w.add(placed(cone((0, -.030, 0), (0, -.058, 0), .0095, .004), q, m), GEM, 110, **gem_, h=.0044)
    # บูตหุ้มข้อ ปากทอง สายรัด หัวรองเท้าทอง
    shoe(w, sex, DARK, COVER, top=.045, r=.018, sole_h=.034, toe=DARK); shin = mirror(H.leg(sex)); feet = dict(lo=(-.36, H.FLOOR, -.22), hi=(.36, .14, .22))
    w.add(band(shin, .035, .010, .072), COVER, 900, **feet, h=.0078); w.add(union(band(shin, .040, .060, .076), band(shin, .040, .006, .020), band(shin, .030, H.ANKLE[1] + .060, H.ANKLE[1] + .078)), GOLD, 1300, **feet, h=.0066)
    return budget(w, 47400)
