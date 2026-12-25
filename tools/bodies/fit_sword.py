"""ชุดนักดาบ: อัศวินเกราะแผ่นซ้อนทับเสื้อเกราะห่วง ผ้าคลุมมีซับใน · ชายมีผ้าหน้ากลางยาว หญิงมีกลีบเกราะสะโพกและผ้าคลุมหางนางแอ่น"""
from melee_kit import *
from armor import pauldron, greave, knee_w, chest_w

MAIN, STEEL, GOLD, BROWN, DEEP, MAIL, DARK, GEM, CREAM, NIGHT, SOLE = range(11)
TONES = [tone('#2f56a6', 'cloth', 0, 'main'), tone('#dbe1ec', 'steel'), tone('#e6b450', 'gold'), tone('#7a4c30', 'leather'), tone('#24427f', 'cloth', 0, 'deep'),
         tone('#a3adc0', 'steel', 0, None, 'dots', '#525d74', .0165, .36), tone('#76819a', 'steel'), tone('#ff4b4b', 'gem', .25), tone('#f1e7d2', 'cloth'), tone('#30344a', 'cloth'), tone('#3b2822', 'leather')]

def crest(y, s):
    """ตราโล่ทึบเจาะรูปดาบชี้ขึ้น · ปลายดาบชี้ลงกับห่วงด้ามและเส้นโค้งข้างอ่านเป็นสมอเรือ จึงห้ามใช้ · y = กลางโล่, s = ครึ่งความกว้าง"""
    at = lambda pts: [(u * s, y + v * s) for u, v in pts]
    shield = poly(at([(-1, .95), (-.5, 1.08), (0, 1.22), (.5, 1.08), (1, .95), (1, .10), (.80, -.50), (.45, -.98), (0, -1.38), (-.45, -.98), (-.80, -.50), (-1, .10)]))
    blade_ = poly(at([(-.19, -.38), (-.19, .62), (0, .92), (.19, .62), (.19, -.38)]))
    sword_ = any2(blade_, path2(at([(-.52, -.40), (.52, -.40)]), .125 * s), path2(at([(0, -.40), (0, -.86)]), .115 * s))
    return lambda u, v: np.maximum(shield(u, v), -sword_(u, v))

def shoulders(w, sex):
    """เกราะไหล่สามชั้น มีสันกลาง ลายแกะ และหมุดตามขอบ"""
    s = 1 if sex == 'm' else .92; size = tuple(np.array((.112, .088, .118)) * s); at = (.030, .030, 0); c = SHOULDER + at
    w.add(pauldron(size, at), STEEL, 1500, rigid='shoulderhalf'); w.add(pauldron(size, at, rim=True), GOLD, 900, rigid='shoulderhalf', h=.007)
    d = np.array(size); n = np.array([.45, .89, 0]) / np.hypot(.45, .89); e = np.array([n[1], -n[0], 0])
    def dome(tilt, turn, out=.0025):  # จุดบนโดม: tilt จากยอด, turn รอบยอด
        a, b = np.radians(tilt), np.radians(turn); q = np.cos(a) * n + np.sin(a) * (np.cos(b) * e + np.sin(b) * Z); return c + q / np.linalg.norm(q / d) + q * out
    ridge = tube([dome(t, 90) for t in np.linspace(-72, 72, 11)], [.004] + [.0085] * 9 + [.004])
    curl = [tube([dome(t, b + k * (t - 25) * 1.1) for t in np.linspace(24, 62, 7)], .0058) for b, k in ((35, 1), (-35, -1))] + [tube([dome(44, b) for b in np.linspace(-26, 26, 7)], .0058)]
    w.put(ridge, GOLD, 380, [c - d, c + d], .02, True, rigid='shoulderhalf'); w.put(union(*curl), DARK, 620, [c - d, c + d], .02, True, h=.0048, rigid='shoulderhalf')
    w.put(dots([dome(73, b, .004) for b in (-120, -75, -38, 0, 38, 75, 120)], .0088), GOLD, 420, [c - d, c + d], .02, True, h=.0052, rigid='shoulderhalf')
    arm_box = [at_arm(.05) - .12, at_arm(.24) + .12]; r = .034
    for t0, t1, q in ((.070, .128, r), (.118, .176, r - .008)):
        w.put(lame(sex, t0, t1, q, .010, 98), STEEL, 900, arm_box, .02, True, h=.0068); w.put(lame_rim(sex, t1, q + .010, 96), GOLD, 420, arm_box, .02, True, h=.0060)

def arms(w, sex):
    """เสื้อเกราะห่วงโผล่ช่วงข้อศอก สนับศอกมีปีก ปลอกแขนปล้อง และแผ่นหลังมือ"""
    w.ratio = .7; gloves(w, sex, BROWN); w.ratio = 1.
    a, b = UPPER + .062, ARM_LEN - .026; arm = on_arm(sex, .029, a + .004, b); w.add(arm, STEEL, 1300)
    w.add(union(cuff(arm, a, a + .024, .009), cuff(arm, b - .024, b, .010)), GOLD, 1200, h=.0072)
    box_ = [at_arm(a) - .10, at_arm(b) + .10]
    w.put(union(*[tube(arm_pt(sex, np.linspace(-78, 78, 9), t, .0315), .0062) for t in (a + .062, a + .096, a + .130)], tube(arm_pt(sex, 0, np.linspace(a + .03, b - .03, 7), .031), .0078)), DARK, 760, box_, .02, True, h=.0052)
    w.put(union(*[cut(shell(H.arm(sex), .014, .0405), lambda p, t=t: np.abs((p - SHOULDER) @ D - t) - .0095, lambda p: (p - SHOULDER) @ BACKHAND + .008, k=.005) for t in (a + .052, b - .052)]), SOLE, 560, box_, .02, True, h=.006)
    e = arm_pt(sex, 8, UPPER + .006, .012)[0]
    w.put(ball(e, (.050, .046, .052)), STEEL, 460, [e], .06, True, h=.0068, rigid='elbowhalf'); w.put(union(tube([e + D * np.cos(q) * .047 + Z * np.sin(q) * .049 + BACKHAND * .012 for q in np.linspace(0, 2 * np.pi, 17)[:-1]], .0075, closed=True)), GOLD, 420, [e], .11, True, h=.006, rigid='elbowhalf')
    at = lambda x, y, z: (H.HAND_AT @ [x, y, z, 1])[:3]; s = 1 if sex == 'm' else .88; back_ = moved(ball((.080 * s, -.002, 0), (.100 * s, .048 * s, .072 * s)), H.HAND_AT); X = H.HAND_AT[:3, 0]; Y = H.HAND_AT[:3, 1]; o = at(0, 0, 0)
    plates = [cut(shell(back_, -.014, .0085 + .0040 * i), lambda p, i=i: np.abs((p - o) @ X - (.112 - .034 * i) * s) - .0205, lambda p: .010 - (p - o) @ Y, k=.005) for i in range(3)]
    w.put(union(*plates), STEEL, 900, [at(.0, -.02, -.07), at(.16, .06, .07)], .03, True, h=.0060, rigid='wrist'); w.put(dots(ray(back_, [at(x * s, 0, z) for x in (.046, .080, .114) for z in (-.022, .022)], np.tile(Y, (6, 1)), .1) + Y * .0125, .0072), GOLD, 200, [at(.02, .05, -.04), at(.13, .06, .04)], .02, True, h=.005, rigid='wrist')

def legs(w, sex):
    k = H.KNEE[1]; leg = H.leg(sex)
    w.add(pants(sex, .012, .62, -.02), NIGHT, 2000, weigh=crotch_w(sex)); w.ratio = .72; boots(w, sex, BROWN, SOLE, .005, None, .022); w.ratio = 1.
    w.add(greave(sex, .037, -.040, k - .030), STEEL, 1200); w.add(union(greave(sex, .046, k - .054, k - .030), greave(sex, .044, -.044, -.024)), GOLD, 1300, h=.0072)
    ys = np.linspace(-.020, k - .056, 7); w.put(union(tube(leg_pt(sex, 0, ys, .0395), .0085), *[tube(leg_pt(sex, np.array([-1, -.5, 0, .5, 1]) * 48, y + np.array([.020, .006, 0, .006, .020]), .0385), .0060) for y in (.020, .052)]), DARK, 560, [leg_at(sex, -.03), leg_at(sex, k)], .13, True, h=.0055)
    w.put(union(*[leg_strap(sex, y, .0475, .011) for y in (.006, .058)]), SOLE, 640, [leg_at(sex, -.03), leg_at(sex, k)], .13, True, h=.0062)
    w.put(union(*[place(buckle(.015, .015, .0056, False), leg_pt(sex, 128, y, .0510)[0], np.cross(UP, leg_pt(sex, 128, y, .048)[0] - leg_at(sex, y)), UP) for y in (.006, .058)]), GOLD, 460, [leg_at(sex, -.03), leg_at(sex, k)], .13, True, h=.005)
    c = front(leg, .160, k - .004) + [0, 0, .006]; w.put(ball(c, (.060, .060, .038)), STEEL, 520, [c], .07, True, h=.0068, weigh=knee_w)
    fan = cut(ball(c + [.048, .004, -.020], (.014, .046, .042)), lambda p: c[0] + .012 - p[:, 0]); w.put(union(fan, tube([c + [np.sin(a) * .050, np.cos(a) * .050, .017] for a in np.linspace(-1.9, 1.9, 11)], .0068), dots([c + [0, 0, .037]], .013, .7), k=.004), GOLD, 620, [c], .08, True, h=.006, weigh=knee_w)
    foot = last(sex); f0 = H.FLOOR  # เกราะเท้าเป็นปล้องซ้อนจากปลายเท้าขึ้นข้อเท้า
    plates = [cut(shell(foot, .008, .0330 + .0040 * i), lambda p, i=i: np.abs(p[:, 2] - .30 * (p[:, 1] - f0) - (.128 - .046 * i)) - .027, above(f0 + .050), k=.006) for i in range(3)]
    w.add(union(*plates), STEEL, 1300, (-.34, f0, -.12), (.34, f0 + .26, .32), .0068); w.add(cut(shell(foot, .008, .0360), lambda p: p[:, 2] + .058, above(f0 + .046), below(f0 + .110), k=.006), STEEL, 460, (-.34, f0, -.24), (.34, f0 + .2, .0), .0068)

def waist(w, sex, skirt_):
    """เข็มขัดสองเส้น กระเป๋า ฝักดาบ และชายเข็มขัด"""
    belt = grow(trunk(sex), .058); w.add(cut(shell(trunk(sex), .0, .058), below(.704), above(.656), k=.010), BROWN, 1300)
    c = front(belt, 0, .684) + [0, 0, .006]; w.put(union(place(buckle(.034, .029, .0078), c, (1, 0, 0), UP)), GOLD, 420, [c], .05, h=.0056)
    tip = [around(skirt_, a, y, .010)[0] for a, y in ((9, .672), (14, .630), (16, .585), (16, .545))]; w.put(union(*[near(box((a + b) / 2, (.016, .026, .006), .005), [a, b], .03) for a, b in zip(tip[:-1], tip[1:])], k=.008), BROWN, 320, tip, .04, h=.006, weigh=skirt_weights()); w.put(ball(tip[-1] + [0, -.022, .002], (.017, .010, .008)), GOLD, 90, [tip[-1]], .05, h=.005, weigh=skirt_weights())
    sling = lambda p: np.abs(p[:, 1] - (.640 - .075 * np.clip(p[:, 0] / .24, -1, 1))) - .015
    w.add(cut(shell(skirt_, -.004, .0125), sling, k=.006), SOLE, 1000, (-.36, .50, -.34), (.36, .76, .34), .0068, sym=False, weigh=skirt_weights())
    a = around(skirt_, 118, .600, .040)[0]; b = a + np.array([.060, -.520, -.215]); X = np.cross(b - a, [1, 0, 0]); m = lambda t: a + (b - a) * t; ax = (b - a) / np.linalg.norm(b - a)
    R = H.frame(a, ax, np.cross(X, ax))[:3, :3]
    w.put(union(box((a + b) / 2, (np.linalg.norm(b - a) / 2, .017, .040), .014, R)), DEEP, 620, [a, b], .06, h=.0068, rigid='skirtbl')
    w.put(union(*[box(m(t), (h, .023, .046), .012, R) for t, h in ((.03, .034), (.40, .013), (.95, .040))], cone(m(1.03), m(1.10), .016, .012), k=.006), GOLD, 760, [a, b], .08, h=.0065, rigid='skirtbl'); g = m(.04) + R[:, 1] * .023; w.put(union(ball(g, .014), ball(m(.04) - R[:, 1] * .023, .014)), GEM, 160, [a], .06, h=.005, rigid='skirtbl')
    pa = around(skirt_, -62, .615, .020)[0]; M = H.frame(pa, np.array([np.cos(np.radians(62)), 0, np.sin(np.radians(62))]), UP)
    for f, slot, n in zip(pouch(.040, .038, .024), (BROWN, SOLE, GOLD), (560, 460, 90)): w.put(moved(f, M), slot, n, [pa], .085, h=.006, rigid='skirtfr')

def plate_art(w, sex, plate):
    """อก: แผ่นท้องซ้อน เส้นแกะ หมุด และตราปีก"""
    k = 1 if sex == 'm' else .9; peak = lambda u: .790 + .085 * np.exp(-(u / .055) ** 2) * (1 if sex == 'm' else .55) + (.0 if sex == 'm' else .25) * np.minimum(np.abs(u), .10)
    # กรอบแคบแค่ลำตัว: กว้างกว่านี้จะไปโดนโคนแขนแล้วได้เศษทองลอยข้างตัว
    low = lambda u, y: np.maximum(y - peak(u), .738 - y)
    w.add(art(plate, low, .0125, -.006, k=.006), STEEL, 1500, (-.27, .70, -.30), (.27, .92, .32), .0072); w.add(art(plate, lambda u, y: np.abs(y - peak(u)) - .0070, .0195, -.012, k=.005), GOLD, 1000, (-.27, .74, -.30), (.27, .93, .32), .0062)
    groove = lambda pts: tube([around(plate, a, y, .0025)[0] for a, y in pts], [.003] + [.0062] * (len(pts) - 2) + [.003])
    lines = [((12, .905), (26, .925), (40, .960), (46, 1.005), (40, 1.045)), ((16, .880), (34, .895), (54, .930), (62, .985)), ((150, .92), (165, .96), (172, 1.03)), ((140, .88), (160, .90), (180, .955))]
    pts = np.vstack([[around(plate, a, y)[0] for a, y in l] for l in lines]); w.put(union(*[groove(l) for l in lines]), DARK, 1000, pts, .02, True, h=.0048)
    spots = [around(plate, a, y, .002)[0] for a, y in ((22, .765), (46, .765), (70, .765), (112, .765), (140, .765), (165, .765), (52, 1.050), (128, 1.04))]; w.put(dots(spots, .0085, .9), GOLD, 420, spots, .02, True, h=.0052)
    y0 = .985; wing = [path2([(.0, y0 - .012), (.040 * k, y0 + .012), (.086 * k, y0 + .050)], .0105), path2([(.0, y0 - .026), (.040 * k, y0 - .008), (.074 * k, y0 + .018)], .0085), path2([(.0, y0 - .040), (.030 * k, y0 - .030), (.054 * k, y0 - .012)], .0070)]
    w.add(art(plate, mir2(any2(*wing, path2([(0, y0), (0, y0 - .085)], .009))), .010, -.004), GOLD, 900, (-.14, .86, .05), (.14, 1.08, .30), .0056); w.put(ball(front(plate, 0, y0 - .012) + [0, 0, .008], (.019, .023, .013)), GEM, 160, [front(plate, 0, y0 - .012)], .035, h=.005)

def sword(sex):
    w = Kit('sword', sex, *TONES); w.budget = .775 if sex == 'm' else .755; m = sex == 'm'; k = 1 if m else .88
    w.add(shirt(sex, .016, None, .60, (.110, .080, .14), .0), MAIL, 2500)
    rows = [(.700, WAIST[sex] + .026, .150), (.58, .240, .180), (.44, .270, .212), (.30, .292, .236)] if m else [(.700, WAIST[sex] + .026, .146), (.58, .246, .184), (.44, .288, .226), (.29, .326, .264)]
    tab = skirt(rows, 6 if m else 9, .018 if m else .030, sex=sex); tab = hollow(tab, 1. if m else 1.07); w.add(tab, MAIN, 2900, weigh=skirt_weights()); lo = rows[-1][0]
    w.add(hollow(skirt_edge(tab, lo - .015, lo + .018, .007), 1. if m else 1.07), GOLD, 1400, weigh=skirt_weights(), h=.0075)
    if m: w.add(art(tab.outer, lambda u, y: np.abs(y - lo - .044) - .0055, .0085, -.004), GOLD, 1300, (-.40, lo, -.34), (.40, lo + .08, .34), .0055, weigh=skirt_weights())
    outer = tab.outer
    if m:  # ผ้าหน้ากลางและหลังกลางยาวลงมาเป็นแฉก มีตราดาบ
        panel = poly([(-.066, .72), (.066, .72), (.082, .262), (.0, .222), (-.082, .262)]); badge = crest(.480, .050)
        hang = lambda p: outer(np.stack([p[:, 0], np.maximum(p[:, 1], lo + .002), p[:, 2]], 1))
        for az, sgn in ((0, 1), (180, -1)):
            area = ((-.13, .19, .05), (.13, .72, .36)) if sgn > 0 else ((-.13, .19, -.36), (.13, .72, -.05))
            w.add(art(hang, panel, .0165, .001, az), CREAM, 760, *area, .0070, weigh=skirt_weights()); w.add(art(hang, outline(panel, .0075), .0260, .000, az), GOLD, 900, *area, .0062, weigh=skirt_weights()); w.add(art(hang, badge, .0245, .010, az), DEEP, 620, *area, .0056, weigh=skirt_weights())
    else:  # กลีบเกราะสะโพกซ้อนสองชั้น เปิดหน้าให้เห็นผ้าบาน
        for y1, slot_out, n in ((.470, .018, 3), (.565, .027, 3)):
            for az in ((30, 74, 118) if n == 3 else ()):
                petal = lambda u, y, y1=y1: np.maximum(np.maximum(np.abs(u) - .062 * np.sqrt(np.clip((y - y1 + .02) / .10, 0, 1)) - .002, y1 - .018 - y), y - .690); at = around(outer, az, np.linspace(y1, .69, 4), .02)
                w.put(art(outer, petal, slot_out, -.011, az, .005), STEEL, 760, at, .085, True, h=.0070, weigh=skirt_weights()); w.put(art(outer, lambda u, y, q=petal: np.maximum(outline(q, .0072)(u, y), y - .66), slot_out + .0085, -.008, az), GOLD, 800, at, .085, True, h=.0058, weigh=skirt_weights())
    plate = vest(sex, lambda p: .038 + .014 * np.exp(-(p[:, 0] / .05) ** 2) * (p[:, 2] > 0), .728, holes=[ball((0, 1.20, .05), (.118, .115, .16))], arm=-.03); w.add(plate, STEEL, 2600)
    w.add(edge(plate, .718, .746, .019), GOLD, 1100); plate_art(w, sex, plate.outer)
    w.add(ring_collar([(1.112, .140 * k, .134 * k), (1.150, .118 * k, .112 * k), (1.186, .116 * k, .108 * k)], .0095), STEEL, 1000, (-.22, 1.0, -.22), (.22, 1.28, .22), .0068)
    w.add(union(neck_stand(sex, .0085, 1.186, 0, .117), neck_stand(sex, .0085, 1.118, 0, .142)), GOLD, 800, (-.22, 1.0, -.22), (.22, 1.3, .22), .0062)
    joint(w, sex, MAIL, .092); seat(w, sex, NIGHT); shoulders(w, sex); arms(w, sex); legs(w, sex); waist(w, sex, outer)
    cape, trim = cloak(plate.outer, bottom=.02 if m else .05, split=0. if m else .20, neck=(.130, .105, .165) if m else (.134, .118, .180), w1=.33 if m else .315)
    w.add(cape, lined(DEEP, CREAM), 3400, *CLOAK_BOX, .0088, weigh=cape_weights); w.add(trim, GOLD, 1500, *CLOAK_BOX, .0078, weigh=cape_weights)
    y0 = .70 if m else .79; mark = crest(y0, .088)  # ผ้าคลุมหญิงผ่ากลาง ตราต้องอยู่พ้นปลายรอยผ่า
    w.add(cloak_art(cape, mark), GOLD, 1000, (-.14, y0 - .14, -.40), (.14, y0 + .18, -.12), .0062, weigh=cape_weights)
    pin = around(plate.outer, 38, 1.085, .020)[0]; w.put(ball(pin, (.026, .026, .017)), GOLD, 240, [pin], .04, True, h=.006, weigh=chest_w); w.put(ball(pin + [.004, 0, .014], (.013, .013, .009)), GEM, 90, [pin], .04, True, h=.005, weigh=chest_w)
    chain = around(plate.outer, np.linspace(-34, 34, 15), 1.078 - .030 * np.cos(np.linspace(-1.5, 1.5, 15)), .013); w.put(links(chain, .0125, .0044, .0185), GOLD, 900, chain, .03, h=.0046, weigh=chest_w)
    return w
