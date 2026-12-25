"""ชุดกีฬา: นักบอล ชุดวอร์ม บาสเกตบอล"""
import numpy as np
from street_kit import *
from street_shoes import shoes
from fit_street import ribbed, ribbed_cuffs, leg_ring, crew, _outline

def side_panel(g, y, a=90.): return around(g, y, a)
def sleeve_trim(w, sex, r, slot, t, hw, out=.0065, sec=WRAP):
    g = tidy_arms(sex, r)  # วางบนแขนล้วน ๆ ไม่ใช่ผิวรวม ใต้รักแร้จึงไม่มีขอบลากไปบนลำตัว
    w.add(both(tape(g, on_sleeve(g, t, RING[::2]), hw, out, sec, True, step=.023, sink=.012, toward=D)), slot)
def leg_stripe(w, sex, L, slot, y0, y1, hw, out, a=90., n=26): w.add(both(tape(L, on_leg(L, sex, np.linspace(y0, y1, n), a), hw, out, step=.026)), slot)
def drawstring(w, leg, slot, tip, y0=.500, y1=.425, x=.014):
    """เชือกรูดเอวสองปลายห้อยพ้นชายเสื้อ"""
    k = np.linspace(0, 1, 7); w.add(join(*[cord(face(leg.outer, s * (x + .012 * k), y0 + (y1 - y0 - .010 * (s > 0)) * k), .0062, f=leg.outer, lift=.007) for s in (-1, 1)]), slot)
    w.add(join(*[cord(face(leg.outer, s * (x + .012), np.array([y1 - .010 * (s > 0), y1 - .016 - .010 * (s > 0)])), .0080, f=leg.outer, lift=.0075) for s in (-1, 1)]), tip)

def jersey(sex):
    m = sex == 'm'
    w = wear('jersey', sex, tone('#d83a45', 'satin', 0, None, 'pin', '#b92935', .074, .5), tone('#fdf8ef', 'knit'), tone('#20305c', 'satin'), tone('#fdf8ef', 'knit'), tone('#ffd23f', 'plastic'), tone('#22242e', 'rubber'), tone('#d83a45', 'knit'), tone('#ffd23f', 'knit'), tone('#20305c', 'knit'), tone('#b92935', 'satin'))
    st, hem = (.215, .475) if m else (.195, .500); g = top(sex, .024, st, hem, (.112, .092, .142), .020, arm_r=.030); O = g.outer; w.add(g, 0, 4000)
    # คอปกตัดสีกับแผ่นสามเหลี่ยมใต้คอ
    crew(g, 2, w, .020 if m else .015, .013, (34, .15)); neck_y = rim(O, g.hole, [0.])[0][1]
    w.add(patch(O, face(O, 0., neck_y - .020), poly([(-.030, .018), (.030, .018), (0, -.026)], .004, 24), .0060), 1)
    # แถบบ่าสองเส้นจากคอถึงแขน · แผงข้างสีเข้มมีกุ๊นทอง
    for a, hw in ((-14, .0062), (12, .0062)): w.add(both(tape(O, on_sleeve(O, np.linspace(-.055, st - .040, 14), a), hw, .0050, step=.023)), 1)
    ys = np.linspace(hem + .012, .860, 18); w.add(both(tape(O, side_panel(O, ys), np.linspace(.040, .022, 6), .0042, step=.026)), 2); w.add(both(*[tape(O, around(O, ys, 90 + k * (15 - 5 * np.linspace(0, 1, 18))), .0036, .0060, WELT, step=.026) for k in (-1, 1)]), 7)
    sleeve_trim(w, sex, .0315, 2, st - .012, .0155); sleeve_trim(w, sex, .0315, 7, st - .036, .0042, .0050, FLAT)
    w.add(tape(O, around(O, hem + .010, RING), .0125, .0065, WRAP, True, step=.026, sink=.012, toward=(0, -1, 0)), 2); w.add(stitch(O, around(O, hem + .030, RING), True), 9)
    # ตราสโมสรบนอกซ้าย หมายเลขหน้าหลังมีขอบสี
    c = face(O, .098 if m else .086, 1.000); sh = poly([(-.027, .028), (0, .034), (.027, .028), (.025, -.010), (0, -.036), (-.025, -.010)], .005); sh = sh * (1.35 if m else 1.2)
    w.add(patch(O, c, sh, .0065), 7); Q = grow(O, .0063); w.add(patch(Q, c, sh * .80, .0030), 8); w.add(patch(grow(Q, .0028), c, star(.0190), .0032), 1)
    ny, nh = (.858, .074) if m else (.850, .064); w.add(digits(O, '7', -.004, ny, nh, .0235, .0042), 8); w.add(digits(O, '7', -.004, ny, nh, .0155, .0070), 1)
    w.add(digits(O, '7', 0, .815, .120 if m else .104, .0330, .0042, -1), 8); w.add(digits(O, '7', 0, .815, .120 if m else .104, .0230, .0072, -1), 1)
    bx = np.linspace(-.120, .120, 14); w.add(tape(O, face(O, bx, 1.010 - .6 * bx ** 2, -1), .0110, .0045), 7); w.add(both(stitch(O, on_sleeve(O, .034, np.linspace(-95, 95, 22)))), 9)
    # กางเกงขาสั้น
    end = .235 if m else .245; leg = trousers(sex, .026, .60, end, .018, .003); L = leg.outer; w.add(leg, 2, 2900); gusset(w, sex, 2, .026); leg_ring(w, sex, leg, 1, end + .010, .0120, .0065)
    leg_stripe(w, sex, L, 1, .46, end + .022, .0125, .0050, n=16); leg_stripe(w, sex, L, 6, .46, end + .022, .0045, .0075, n=16); w.add(digits(L, '7', .150, end + .085, .036, .0095, .0050), 1); drawstring(w, leg, 1, 7, .470, .400)
    # ถุงเท้าพับขอบ มีสนับแข้งนูนข้างใน และแถบสี
    top_ = .142 if m else .150; sock = cloth(mirror(H.leg(sex)), lambda p: .012 + .006 * np.exp(-((p[:, 1] - .030) / .055) ** 2) * ease(-.01, .05, p[:, 2]), below(top_), above(H.ANKLE[1] - .055), deep=-.006); w.add(sock, 3, 1800, (-.36, -.4, -.2), (.36, .24, .32)); K = sock.outer
    w.add(both(tape(K, on_leg(K, sex, top_ - .018, RING[::2]), .024, .0085, WRAP, True, step=.0150, sink=.012, toward=(0, 1, 0), ribs=(15, .18))), 6); w.add(both(*[tape(K, on_leg(K, sex, y, RING[::2]), .0062, .0035, closed=True, step=.023) for y in (.078, .056)]), 6)
    w.add(both(stitch(K, _outline(K, on_leg(K, sex, .010, 4.), rrect(.028, .036, .012)), True)), 9)
    shoes(w, sex, 4, 5, 1, 5, 1, tongue=4, toe=None, top=H.ANKLE[1] - .012, rows=3, studs=True, logo='bars', sole_h=.030); return w

def track(sex):
    m = sex == 'm'
    w = soft_wear('track', sex, tone('#24407c', 'satin'), tone('#fbf6ec', 'satin'), tone('#ef4a4a', 'satin'), tone('#fbf6ec', 'rubber'), tone('#dfe5ee', 'steel'), tone('#1b2f5e', 'rib'), tone('#fbf6ec', 'knit'), tone('#7fb2ea', 'satin'), tone('#16264c', 'satin'), tone('#ef4a4a', 'rubber'))
    hem = .515 if m else .550; g = top(sex, .030, None, hem, (.106, .080, .138), .008, blouse=.012, arm_r=.034); O = g.outer; w.add(g, 0, 4000); acc = 2 if m else 7
    line = resample(rim(O, g.hole, RING), .011, True); w.add(stand_collar(O, line, .050 if m else .044, .014, .06), 0)
    ringy = line + np.array([0, .052 if m else .046, 0]) - (line - np.array(NECK)) * [.03, 0, .03]; w.add(cord(ringy, .0062, True, step=.013), 1)
    # แผงบ่าสีขาวรูปตัววีมีกุ๊นแดง ทั้งหน้าและหลัง
    W = .268 if m else .232
    for side in (1, -1):
        x = np.linspace(-W, W, 34); y = (.945 if m else .930) + .30 * np.abs(x); w.add(tape(O, face(O, x, y, side), .0250, .0050, step=.013), 1); w.add(tape(O, face(O, x, y - .042, side), .0080, .0050, step=.013), acc)
        w.add(tape(O, face(O, x, y + .034, side), .0032, .0055, WELT, step=.023), 7 if m else 1)
    # ซิปโลหะมีหัวรูด
    neck_y = line[0][1]; zy = np.linspace(hem + .040, neck_y - .004, 40); w.add(tape(O, face(O, 0., zy), .0135, .0070, step=.026), 8); Z = grow(O, .0068); w.add(teeth(Z, face(Z, 0., zy), .0060, .0125), 4)
    c = face(Z, 0., neck_y - .045 if m else neck_y - .080)[0]; w.add(join(patch(Z, c, rrect(.0085, .011, .004, 16), .0095), cord(curve([c + [0, -.006, .010], c + [.007, -.020, .011], c + [0, -.032, .010], c + [-.007, -.020, .011]], 4), .0036, True, sides=6)), 4)
    # แถบแขน กระเป๋าซิปเฉียง ตะเข็บวงแขน
    t = np.linspace(.085, ARM_LEN - .080, 26); w.add(both(tape(O, on_sleeve(O, t, 0.), .0125, .0050, step=.026)), 1); w.add(both(tape(O, on_sleeve(O, t, 0.), .0040, .0075, step=.026)), acc)
    k = np.linspace(0, 1, 8); pz = face(O, (.125 + .060 * k) * (1 if m else .88), hem + .185 - .115 * k); w.add(both(tape(O, pz, .0098, .0055, step=.014)), 8); PZ = grow(O, .0053); w.add(both(teeth(PZ, pz, .0045, .0115), cord(np.stack([pz[0], pz[0] + [.003, -.022, .004]]), .0048, f=PZ, lift=.007)), 4)
    ribbed(w, g, 5, hem + .010, .031, .0095, 44); ribbed_cuffs(w, sex, g, 5, ARM_LEN - .034, .030, .008, 22)
    sh = oval(.030, m=22); cr = face(O, .100 if m else .088, .885); w.add(patch(O, cr, sh, .0060), acc); w.add(patch(grow(O, .0058), cr, star(.0215), .0032), 1)
    w.add(join(*[tape(O, face(O, np.linspace(-.105, .105, 9) * (1 - .20 * i), .790 - .040 * i + .035 * np.linspace(-1, 1, 9) ** 2, -1), .0105, .0045) for i in range(3)]), acc)
    # กางเกงวอร์ม
    leg = trousers(sex, .024 if m else .021, .62, -.082, .010, .0045); L = leg.outer; w.add(leg, 0, 2900, h=.0084); gusset(w, sex, 0, .024 if m else .021); leg_stripe(w, sex, L, 1, .50, -.066, .0135, .0050, n=32); leg_stripe(w, sex, L, acc, .50, -.066, .0042, .0078, n=32); leg_ring(w, sex, leg, 5, -.092, .024, .0065, (20, .22))
    p = on_leg(L, sex, np.linspace(.470, .385, 8), np.linspace(36, 66, 8)); w.add(both(tape(L, p, .0085, .0050, step=.014)), 8); PL = grow(L, .0048); w.add(both(teeth(PL, p, .0042, .0115)), 4)
    w.add(both(*[tape(L, on_leg(L, sex, y, np.linspace(-44, 44, 11)), .0030, .0038, WELT, step=.023) for y in ((.190, .105) if m else (.190,))]), 8)
    if m: drawstring(w, leg, 6, 4, .500, .420)
    shoes(w, sex, 3, 6, 6, 9 if m else 7, 4, tongue=8, toe=None, logo='wave', sock=6, sole_h=.040, heel=.018); return w

def hoops(sex):
    m = sex == 'm'
    w = wear('hoops', sex, tone('#6b3fb5', 'satin'), tone('#ffc93c', 'satin'), tone('#fbf6ec', 'knit'), tone('#fbf6ec', 'leather'), tone('#6b3fb5', 'rubber'), tone('#4a2a86', 'satin'), tone('#ffc93c', 'rib'), tone('#fbf6ec', 'satin'), tone('#2a2440', 'knit'), tone('#ffc93c', 'leather'))
    tee = top(sex, .011, .205 if m else .185, .56, (.106, .086, .140), 0, arm_r=.019); w.add(tee, 8 if m else 2, 1400); crew(tee, 8 if m else 2, w, .010, .010); sleeve_trim(w, sex, .0200, 1, (.205 if m else .185) - .012, .0100, .0045)
    # เสื้อกล้าม: วงแขนเว้าเป็นวงรีจากบ่าถึงข้างอก สายบ่าจึงอยู่กับลำตัว ไม่กระดกตามแขน
    k = 1 if m else .88; hem = .478 if m else .505; arm = mirror(ball(((.262) * k, 1.050, 0), (.112 * k, .165, .30))); neck_ = (.108, .150, .146) if m else (.104, .150, .152)
    base = torso_legs(sex); hs = [ball(NECK, neck_), arm]; g = cloth(base, loose(.027, .016), above(hem), below(1.24), holes=hs); O = g.outer; T = on_trunk(sex); sew = lambda f, slot, n=0: w.add(f, slot, n or 1500, weigh=T); sew(g, 0, 3350)
    a = np.radians(RING); hole_line = lambda hole, p: (lambda q: snap(O, q, 3))(_meet(O, hole, p))
    nl = resample(_loop(hole_line(hs[0], np.array(NECK) + np.stack([np.sin(a) * .10 * k, -.10 + 0 * a - .05 * np.cos(a), np.cos(a) * .12], 1))), .024, True); sew(cord(nl, .0098, True, squash=.8), 1)
    al = resample(hole_line(arm, np.stack([.190 * k + 0 * a + .02 * np.cos(a), 1.03 + .125 * np.cos(a), .115 * np.sin(a)], 1)), .024, True); sew(both(cord(al, .0095, True, squash=.8)), 1)
    sew(stitch(O, snap(O, nl + _away(O, nl) * .020), True), 5)
    # แผงข้างตัดสี ชายเสื้อ ตัวเลขสองชั้น แถบเหนือเลข
    ys = np.linspace(hem + .014, .850, 18); sew(both(tape(O, around(O, ys, 90.), np.linspace(.046, .024, 6), .0042, step=.026)), 5); sew(both(*[tape(O, around(O, ys, 90 + s * (17 - 6 * np.linspace(0, 1, 18))), .0044, .0060, step=.026) for s in (-1, 1)]), 1)
    sew(tape(O, around(O, hem + .010, RING), .0130, .0068, WRAP, True, step=.026, sink=.012, toward=(0, -1, 0)), 1); sew(tape(O, around(O, hem + .034, RING), .0040, .0045, closed=True, step=.026), 7)
    nh = .076 if m else .068; sew(digits(O, '10', .004, .860, nh, .0215, .0042), 5); sew(digits(O, '10', .004, .860, nh, .0135, .0072), 1); sew(digits(O, '10', .004, .820, .108 if m else .094, .0290, .0042, -1), 5); sew(digits(O, '10', .004, .820, .108 if m else .094, .0190, .0072, -1), 1)
    bx = np.linspace(-.085, .085, 12) * k; sew(tape(O, face(O, bx, 1.000 - .5 * bx ** 2, -1), .0085, .0045), 7); sew(patch(O, face(O, .078 * k, .995), star(.0230), .0060), 7)
    # กางเกงบาส: ขอบเอวยืด เชือกรูด แถบข้าง ผ่าชาย
    end = .150 if m else .190; leg = trousers(sex, .030, .60, end, .024, .003); L = leg.outer; w.add(leg, 0, 2420); gusset(w, sex, 0, .030); leg_ring(w, sex, leg, 1, end + .011, .0130, .0068); leg_ring(w, sex, leg, 7, end + .035, .0040, .0045, sec=FLAT)
    leg_stripe(w, sex, L, 5, .455, end + .048, .0250, .0042, n=18); leg_stripe(w, sex, L, 1, .455, end + .048, .0040, .0068, 72., 18); leg_stripe(w, sex, L, 1, .455, end + .048, .0040, .0068, 108., 18); w.add(both(patch(L, on_leg(L, sex, end + .062, 90.), poly([(-.030, -.022), (.030, -.022), (0, .034)], .003, 24), .0072)), 1)
    drawstring(w, leg, 7, 1, .472, .395); w.add(patch(L, on_leg(L, sex, end + .080, 8.), star(.0290), .0060), 7)
    # ปลอกแขนข้างซ้าย สายรัดข้อมือสองข้าง
    A = grow(H.arm(sex), .009); a0, a1 = .285, ARM_LEN - .085; band_ = lambda t, hw, out, sec=WRAP, r=None: tape(A, on_sleeve(A, t, RING[::2]), hw, out, sec, True, step=.0100 if r else .016, sink=.007, toward=D, ribs=r)
    long_ = [(-1, None), (-1, .5), (-.97, 1), (-.5, 1), (0, 1), (.5, 1), (.97, 1), (1, .5), (1, None)]; f = tape(grow(H.arm(sex), .004), on_sleeve(A, (a0 + a1) / 2, RING[::2]), (a1 - a0) / 2, .0050, long_, True, step=.022, toward=D)
    f.solid = cut(grow(H.arm(sex), .009), lambda p: (p - SHOULDER) @ D - a1 + .02, lambda p: a0 + .02 - (p - SHOULDER) @ D); w.add(f, 8)
    w.add(join(band_(a0 + .006, .0105, .0045), band_(a1 - .004, .0080, .0040), tape(A, on_sleeve(A, np.linspace(a0 + .03, a1 - .02, 14), 8.), .0060, .0040)), 1)
    w.add(join(band_(ARM_LEN - .046, .0230, .0125, WRAP, (13, .16)), flip(band_(ARM_LEN - .056, .0290, .0125, WRAP, (13, .16)))), 6 if m else 2); w.add(flip(band_(ARM_LEN - .056, .0055, .0150, FLAT)), 0)
    # ถุงเท้ายาวกับรองเท้าหุ้มข้อมีสายรัด
    skin, sock = shoes(w, sex, 3, 4, 7, 9, 4, tongue=4, toe=3 if m else 9, top=-.052, rows=3, logo='ball', strap=4, sock=2, sock_top=.045, sole_h=.040, r=.019); K = sock.outer
    w.add(both(tape(K, on_leg(K, sex, .034, RING[::2]), .0135, .0060, WRAP, True, step=.0150, sink=.010, toward=(0, 1, 0), ribs=(14, .2))), 2); w.add(both(*[tape(K, on_leg(K, sex, y, RING[::2]), .0045, .0030, closed=True, step=.023) for y in (.010, -.004)]), 0); return w
def _meet(f, hole, p):
    """แนวตัดของผิวผ้ากับรูปากเสื้อ"""
    for _ in range(24): p = snap(hole, snap(f, p, 1), 1)
    return p
def _loop(p):
    """เรียงจุดตามมุมรอบคอ จุดหลังคอที่ไหลมากองกันจึงไม่ทำให้กุ๊นวนเป็นปม"""
    a = np.arctan2(p[:, 0], p[:, 2] - NECK[2]); p = p[np.argsort(a)]
    for _ in range(3): p = (p * 2 + np.roll(p, 1, 0) + np.roll(p, -1, 0)) / 4
    return p
def _away(f, line):
    n = slope(f, line)[1]; b = np.cross(tangents(line, True), n); c = line - line.mean(0); return b * np.sign((b * c).sum(1))[:, None]
