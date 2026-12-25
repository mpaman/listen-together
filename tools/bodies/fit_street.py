"""ชุดลำลอง: ฮู้ดดี้ แจ็กเก็ตยีนส์ เชิ้ตคลุมเสื้อยืด · ชุดกีฬาอยู่ใน fit_sport.py"""
import numpy as np
from street_kit import *
from street_shoes import shoes

ARC = np.linspace(-1, 1, 41)
def slab(w, x): return lambda p: np.abs(p[:, 0] - x) - w

# ---------- ชิ้นที่ใช้ร่วมกัน ----------
def ribbed(w, g, slot, y, hw, out=.010, n=40, sleeve_ring=None, a0=0):
    """ขอบริบชายเสื้อ มีร่องจริงรอบตัว"""
    w.add(tape(g.outer, around(g.outer, y, RING), hw, out, WRAP, True, step=.0100, sink=.012, toward=(0, -1, 0), ribs=(n, .24)), slot)
def ribbed_cuffs(w, sex, g, slot, t, hw, out=.009, n=22):
    w.add(both(tape(g.outer, on_sleeve(g.outer, t, RING[::2]), hw, out, WRAP, True, step=.0100, sink=.012, toward=D, ribs=(n, .24))), slot)
def leg_ring(w, sex, g, slot, y, hw, out=.008, ribs=None, step=.034, sec=WRAP):
    w.add(both(tape(g.outer, on_leg(g.outer, sex, y, RING[::2]), hw, out, sec, True, step=.0100 if ribs else step, sink=.012, toward=(0, -1, 0), ribs=ribs)), slot)
def slant_pockets(w, sex, leg, thread, welt, y0=.585, y1=.490):
    """กระเป๋าเฉียงหน้ากางเกงพร้อมเดินด้ายคู่"""
    k = np.linspace(0, 1, 9); line = on_leg(leg.outer, sex, y0 + (y1 - y0) * k, 22 + 52 * k ** 1.3); w.add(both(tape(leg.outer, line, .0050, .0055, WELT, step=.023)), welt)
    w.add(both(stitch(leg.outer, line + [-.012, -.008, 0])), thread)
def back_pockets(w, sex, leg, slot, thread, y=.470, a=168, flap=None):
    at = on_leg(leg.outer, sex, y, a); shape = poly([(-.036, .036), (.036, .036), (.036, -.020), (0, -.040), (-.036, -.020)], .008)
    w.add(both(patch(leg.outer, at, shape, .0065)), slot); g = grow(leg.outer, .0062)
    w.add(both(stitch(g, _outline(g, at, shape * .80), True, dash=.010, gap=.008)), thread)
    if flap is not None: w.add(both(patch(g, snap(g, at + [0, .030, 0]), rrect(.038, .012, .006, 26), .006)), slot); w.add(both(button(g, snap(g, at + [0, .028, -.002]), .0075, .011)), flap)
def _outline(f, at, shape, up=(0, 1, 0)):
    at = snap(f, np.atleast_2d(at)); n = slope(f, at)[1][0]; v = np.asarray(up, float) - n * (np.asarray(up, float) @ n); v /= np.linalg.norm(v); return snap(f, at + shape[:, :1] * np.cross(v, n) + shape[:, 1:] * v, 4)
def belt(w, sex, leg, leather, metal, cloth_slot, y, hw=.0165, loops=(28, 72, 118, 160)):
    """เข็มขัดพันบนขอบกางเกงจริง มีหูร้อยและหัวเข็มขัด"""
    g = leg.outer; ring = around(g, y, RING); w.add(tape(g, ring, hw, .0085, WRAP, True, step=.023, sink=.014, toward=(0, 1, 0)), leather)
    if loops: w.add(both(*[tape(g, around(g, np.linspace(y - hw - .006, y + hw + .004, 5), a), .0062, .0150, step=.010) for a in loops]), cloth_slot)
    c = face(g, 0., y); w.add(join(frame(g, c, rrect(.027, hw + .005, .007, 24), .0058, .013), cord([c[0] + [-.004, 0, .017], c[0] + [.024, 0, .016]], .0042, sides=6)), metal)
    w.add(join(*[patch(g, face(g, x, y), oval(.0036, m=8), .0100, [(1, None), (1, 1), (0, 1)]) for x in (.046, .062, .078)]), metal)
def crew(g, slot, w, h=.016, thick=.012, ribs=None):
    w.add(stand_collar(g.outer, resample(rim(g.outer, g.hole, RING), .011, True), h, thick, .10, True, ribs), slot)
def front_edge(g, gap, y0, y1, n=40):
    """แนวขอบเปิดหน้าเสื้อฝั่งซ้าย ไล่จากล่างขึ้นบน"""
    y = np.linspace(y0, y1, n); return face(g.outer, gap(y), y)
def open_rim(g, gap, deg0=8):
    """เส้นคอของเสื้อเปิดหน้า เริ่มจากขอบสาบซ้าย อ้อมหลังคอ จบที่ขอบสาบขวา"""
    a = np.linspace(deg0, 180, 60); p = rim(g.outer, g.hole, a); ok = (np.abs(p[:, 0]) >= gap(p[:, 1]) - .002) | (p[:, 2] < 0); p = p[ok.argmax():]
    half_ = resample(p, .012); return np.vstack([half_, half_[-2::-1] * [-1, 1, 1]])
def open_ring(g, gap, y, step=6.):
    """รอบเอวของเสื้อเปิดหน้า"""
    c = face(g.outer, gap(np.array([y])), y)[0]; a0 = np.degrees(np.arctan2(c[0], c[2])); return around(g.outer, y, np.arange(a0, 360 - a0 + .1, (360 - 2 * a0) / 70))

# ---------- ฮู้ดดี้ ----------
def hood(sex):
    """ฮู้ดพับหลังคอ เปิดปากจริง มองเห็นซับในจากด้านบน"""
    k = 1 if sex == 'm' else .90
    ring = mirror(tube(curve([(.020 * k, 1.082, .152), (.082 * k, 1.132, .116), (.138 * k, 1.170, .018), (.132 * k, 1.178, -.086), (.060 * k, 1.170, -.150), (0, 1.166, -.162)], 4), np.interp(np.linspace(0, 1, 21), [0, .2, .5, 1], [.018, .034, .044, .046])))
    sack = union(ball((0, 1.075, -.190), (.168 * k, .118, .078)), ball((0, 1.000, -.194), (.100 * k, .080, .052)), k=.07); outer = union(ring, sack, k=.05)
    neck_hole = ball((0, 1.27, -.012), (.112 * k, .13, .122)); mouth = ball((0, 1.200, -.166), (.112 * k, .125, .040))
    lining = cut(shell(mouth, -.018, -.008), grow(outer, -.003), k=.003)  # ลอยพ้นผิวปากฮู้ด ไม่งั้นสองผิวแย่งกันจนเห็นเป็นเศษ
    return minus(outer, neck_hole, mouth, k=.016), lining, outer, mouth
def hoodie(sex):
    m = sex == 'm'
    w = soft_wear('hoodie', sex, tone('#2fa7a0', 'fleece'), tone('#1f7f7c', 'rib'), tone('#3b4263', 'cloth'), tone('#f6f1e7', 'rubber'), tone('#ffc23d', 'leather'), tone('#f6f1e7', 'knit'), tone('#ffd98a' if m else '#ffb3a7', 'fleece'), tone('#176460', 'knit'), tone('#c9ccd6', 'steel'), tone('#2a2f4a', 'cloth'), tone('#e8643c', 'knit'))
    g = top(sex, .032, hem=.520 if m else .545, neck=(.116, .098, .150), drop=.010, blouse=.014, arm_r=.036); O = g.outer; hem = .520 if m else .545
    w.add(g, 0, 4000); bag, lining, _, mouth = hood(sex); box_ = ((-.32, .85, -.36), (.32, 1.35, .24))
    w.add(bag, 0, 2000, *box_, h=.0074); w.add(lining, 6, 600, *box_, h=.0066)
    ribbed(w, g, 1, hem + .010, .034, .0095, 44); ribbed_cuffs(w, sex, g, 1, ARM_LEN - .036, .032, .008, 22)
    # กระเป๋าจิงโจ้: ปากสองข้างเป็นช่องมืด มีกุ๊นและเดินด้าย
    y = hem + .128; W = 1 if m else .88; shape = poly([(-.098 * W, .070), (.098 * W, .070), (.164 * W, .002), (.164 * W, -.066), (-.164 * W, -.066), (-.164 * W, .002)], .014, 48); at = face(O, 0., y)
    w.add(patch(O, at, shape, .0115, [(1, None), (1, .6), (.95, 1), (.6, 1), (0, 1)]), 1); P = grow(O, .0112)
    lip = lambda k, dx, f=P: _outline(f, at, np.stack([(np.linspace(.101, .160, 9) * W + dx) * k, np.linspace(.066, .005, 9) + dx * .8], 1))  # ไล่ตามขอบแผ่นกระเป๋าจริง
    w.add(join(*[tape(P, lip(k, -.004), .0085, .0050, WELT, step=.012) for k in (-1, 1)]), 7); w.add(join(*[tape(O, lip(k, .007, O), .0085, .0035, step=.012) for k in (-1, 1)]), 9)
    w.add(join(stitch(P, face(P, np.linspace(-.086, .086, 14) * W, y + .060)), stitch(P, face(P, np.linspace(-.148, .148, 20) * W, y - .055)), *[stitch(P, lip(k, -.019)) for k in (-1, 1)]), 5)
    # ตะเข็บวงแขน ตะเข็บข้าง และแถบคอหลัง
    w.add(both(tape(O, on_sleeve(O, .040, np.linspace(-100, 100, 24)), .0042, .0034, WELT, step=.023)), 1)
    # เชือกฮู้ดร้อยตาไก่ ปลายหุ้มโลหะ
    x0 = .052 if m else .046; ys = np.linspace(1.068, .955 if m else .965, 10); eye = face(O, x0, 1.072)
    w.add(both(patch(O, eye, oval(.0115, m=14), .010, [(1, None), (1, .7), (.8, 1), (.45, .7), (0, .4)])), 8)
    w.add(both(cord(face(O, x0 + .006 * np.sin(np.linspace(0, 4, 10)) + .004, ys), .0066, f=O, lift=.0065)), 5); tip = face(O, x0 + .004 + .006 * np.sin(4), np.array([ys[-1] + .004, ys[-1] - .022])); w.add(both(cord(tip, .0088, f=O, lift=.0075)), 8)
    # ลายอก: แท่งเสียงห้าแท่ง · ลายหลัง: แผ่นเสียง
    for i, (h, slot) in enumerate(((.026, 4), (.046, 5), (.064, 10), (.042, 5), (.028, 4))): w.add(tape(O, face(O, (i - 2) * .0340, np.linspace(-h, h, 7) * (1 if m else .9) + (.868 if m else .872)), .0110, .0050, step=.016), slot)
    c = face(O, 0., .752 if m else .765, -1); R = .112 if m else .095; w.add(patch(O, c, oval(R, m=40), .0050, [(1, None), (1, .6), (.96, 1), (.66, 1), (.33, 1), (0, 1)]), 9); V = grow(O, .0050)
    w.add(join(*[tape(V, _outline(V, c, oval(R * k, m=36)), .0020, .0018, WELT, True, step=.026, sink=.002) for k in (.86, .70, .54)]), 8); w.add(patch(V, c, oval(R * .36, m=20), .0030), 4); w.add(patch(V, c, oval(R * .09, m=8), .0050), 5)
    # กางเกงจ็อกเกอร์
    leg = trousers(sex, .022, .64, -.088, .012, .0045); L = leg.outer; w.add(leg, 2, 2900, h=.0084); gusset(w, sex, 2, .022); leg_ring(w, sex, leg, 9, -.098, .024, .0065, (20, .22)); slant_pockets(w, sex, leg, 5, 9, .52, .435)
    if m:  # ชายมีกระเป๋าคาร์โก้ หญิงมีแถบข้าง
        at = on_leg(L, sex, .215, 88.); w.add(both(patch(L, at, rrect(.043, .046, .009), .0110)), 2); Q = grow(L, .0108); w.add(both(patch(Q, snap(Q, at + [0, .034, 0]), rrect(.046, .017, .006), .0070)), 9); w.add(both(stitch(Q, _outline(Q, at, rrect(.036, .039, .008)), True)), 5); w.add(both(button(Q, snap(Q, at + [0, .030, 0]), .008, .012)), 8)
    else: w.add(both(tape(L, on_leg(L, sex, np.linspace(.50, -.070, 30), 90.), .0095, .0055)), 0); w.add(both(tape(L, on_leg(L, sex, np.linspace(.50, -.070, 30), 90.), .0030, .0080)), 5)
    back_pockets(w, sex, leg, 2, 5, .455)
    shoes(w, sex, 4, 3, 5, 10 if m else 0, 5, tongue=3, toe=3, sock=5, logo='wave'); return w

# ---------- แจ็กเก็ตยีนส์ ----------
def denim(sex):
    m = sex == 'm'
    w = soft_wear('denim', sex, tone('#4a78b0', 'denim'), tone('#f4efe6', 'knit', 0, None, 'hoop', '#d9534f', .062, .30), tone('#2f3447', 'denim'), tone('#e6ad4a', 'gold'), tone('#f7f3ea', 'rubber'), tone('#d9534f', 'leather'), tone('#3c659a', 'denim'), tone('#8a5a3a', 'leather'), tone('#f0b45c', 'knit'), tone('#f4efe6', 'knit'), tone('#22283a', 'denim'), tone('#7fa6d4', 'denim'), tone('#fff7ec', 'cloth'))
    tee = top(sex, .012, .10, .57, (.112, .088, .146), 0); w.add(bib(tee), 1, 1100); crew(tee, 5, w, .012, .011)
    gap = lambda y: .046 + (.050 if m else .042) * np.clip((y - .56) / .55, 0, 1) ** 1.2
    hem = .535 if m else .570; g = top(sex, .034, None, hem, (.132, .086, .158), .006, gap, blouse=.010, arm_r=.036); O = g.outer; w.add(g, 0, 4000); T = 8
    # ขอบเอว: แถบพับสองชั้น มีแถบปรับเอวข้างหลังพร้อมกระดุม
    band_ = open_ring(g, gap, hem + .022); w.add(tape(O, band_, .031, .0095, WRAP, step=.023, sink=.012, toward=(0, -1, 0)), 6); B = grow(O, .0092)
    for dy in (.022, -.022): w.add(stitch(B, open_ring(g, gap, hem + .022 + dy)), T)
    w.add(both(tape(B, around(B, hem + .022, np.linspace(118, 150, 8)), .0125, .0070, step=.012), ), 0); w.add(both(button(B, around(B, hem + .022, 121.), .0095, .012)), 3)
    # สาบหน้า กระดุมฝั่งหนึ่ง รังดุมอีกฝั่ง
    y1 = 1.075; edge_ = front_edge(g, lambda y: gap(y) + .0125, hem + .052, y1); w.add(both(tape(O, edge_, .0165, .0075, WRAP[::1], step=.026, sink=.014, toward=(-1, 0, 0))), 6); S = grow(O, .0073)
    w.add(both(stitch(S, front_edge(g, lambda y: gap(y) + .0245, hem + .052, y1 - .02))), T); by = np.linspace(hem + .10, 1.01, 5); w.add(join(*[button(S, face(S, gap(y) + .012, y), .0108, .0085) for y in np.r_[by, hem + .022]]), 3)
    w.add(join(*[tape(S, face(S, -(gap(y) + np.linspace(.003, .021, 5)), y), .0026, .0030, WELT, step=.008) for y in np.r_[by, hem + .022]]), T)
    # ตัดต่ออก ตัดต่อหลัง และตะเข็บตัววี
    yoke = lambda x: 1.002 - .02 * np.abs(x) / .2; xs = np.linspace(.118 if m else .100, .232 if m else .205, 12); front_yoke = face(O, xs, yoke(xs)); w.add(both(tape(O, front_yoke, .0040, .0045, WELT, step=.023)), 11); w.add(both(stitch(O, front_yoke - [0, .013, 0])), T)
    bx = np.linspace(-1, 1, 25) * (.232 if m else .205); byoke = face(O, bx, 1.000 - .050 * (1 - np.abs(bx) / .23) ** 1.0, -1); w.add(tape(O, byoke, .0042, .0045, WELT, step=.023), 11); w.add(stitch(O, byoke - [0, .013, 0]), T)
    for x_top, x_low, side in ((.168, .118, 1), (.118, .070, -1)):
        k = np.linspace(0, 1, 16); x_ = (x_top + (x_low - x_top) * k) * (1 if m else .88); y_ = np.linspace(.858 if side > 0 else .950, hem + .060, 16); line = face(O, x_, y_, side); w.add(both(tape(O, line, .0036, .0040, WELT, step=.026)), 11); w.add(both(stitch(O, line + [.011, 0, 0])), T)
    # กระเป๋าอกฝาแหลม
    px = .162 if m else .142; at = face(O, px, .912); shape = poly([(-.040, .044), (.040, .044), (.040, -.028), (0, -.046), (-.040, -.028)], .007); w.add(both(patch(O, at, shape * (1 if m else .9), .0085)), 0); Q = grow(O, .0083); w.add(both(stitch(Q, _outline(Q, at, shape * (.82 if m else .72)), True, dash=.011, gap=.008)), T)
    flap_ = poly([(-.045, .018), (.045, .018), (.045, -.010), (0, -.030), (-.045, -.010)], .006) * (1 if m else .9); fat_ = snap(Q, at + [0, .036, 0]); w.add(both(patch(Q, fat_, flap_, .0085)), 6); w.add(both(button(Q, snap(Q, at + [0, .024, 0]), .0095, .0145)), 3)
    # ปลายแขนพับ เห็นด้านในผ้าสีอ่อน
    w.add(both(tape(O, on_sleeve(O, ARM_LEN - .038, RING[::2]), .030, .0110, WRAP, True, step=.023, sink=.012, toward=D)), 11 if not m else 6); C = grow(O, .0106); w.add(both(stitch(C, on_sleeve(C, ARM_LEN - .060, RING[::3]), True)), T); w.add(both(button(C, on_sleeve(C, ARM_LEN - .036, 60.), .0095, .009)), 3)
    w.add(both(stitch(O, on_sleeve(O, .036, np.linspace(-95, 95, 24)))), T); w.add(both(stitch(O, on_sleeve(O, np.linspace(.09, ARM_LEN - .075, 20), -28.))), T)
    line = open_rim(g, gap); u = np.abs(np.linspace(-1, 1, len(line))); tip = np.stack([-.012 * np.sign(line[:, 0]) * u ** 6, -.026 * u ** 5, 0 * u], 1); w.add(fold_collar(O, line, .044 - .022 * u ** 2, .052 + .022 * u ** 4, tip, .011), 6)
    # ป้ายหนังด้านหลังเอว
    w.add(patch(B, around(B, hem + .022, 180.), rrect(.030, .0175, .004, 24), .0050), 7)
    # กางเกง เข็มขัด ปลายขาพับ
    leg = trousers(sex, .020, .628, -.112, .010, .0045); L = leg.outer; w.add(leg, 2, 2900, h=.0084); gusset(w, sex, 2, .020); belt(w, sex, leg, 7, 3, 10, .606); slant_pockets(w, sex, leg, T, 10, .555, .470); back_pockets(w, sex, leg, 10, T, .470)
    w.add(stitch(L, np.vstack([face(L, .020, np.linspace(.575, .470, 8)), face(L, .004, .455)])), T); w.add(both(stitch(L, on_leg(L, sex, np.linspace(.42, -.062, 26), 68.))), T)
    leg_ring(w, sex, leg, 11, -.092, .026, .0100); E = grow(L, .0096); w.add(both(stitch(E, on_leg(E, sex, -.072, RING[::3]), True)), T)
    shoes(w, sex, 5, 4, 9, 9 if m else 6, 9, tongue=5, toe=4, sock=9, logo='panel'); return w

# ---------- เชิ้ตคลุมเสื้อยืด ----------
def flannel(sex):
    m = sex == 'm'
    w = soft_wear('flannel', sex, tone('#b93a35', 'cloth', 0, None, 'plaid', '#2b2230', .092, .34), tone('#f2ece0', 'knit'), tone('#7b6a52', 'cloth'), tone('#6b4128', 'leather'), tone('#efe3cd', 'rubber'), tone('#2b2230', 'leather'), tone('#efbf5a', 'gold'), tone('#8e2a2a', 'cloth'), tone('#f2ece0', 'cloth'), tone('#5d4f3c', 'cloth'), tone('#d8c7a4', 'knit'), tone('#3a2a20', 'rubber'), tone('#d98a7a', 'cloth'))
    tee = top(sex, .012, .12, .57, (.112, .088, .146), 0); w.add(bib(tee), 1, 1100); crew(tee, 10, w, .012, .011); T = 8
    if m: gap = lambda y: .040 + .036 * np.clip((y - .50) / .55, 0, 1) + .035 * np.clip((.60 - y) / .15, 0, 1)
    else: gap = lambda y: .012 + .062 * np.clip((y - .64) / .40, 0, 1) ** .8
    a = np.degrees; hem = (lambda p: .470 + .045 * np.exp(-((np.abs(np.arctan2(p[:, 0], p[:, 2] + 1e-6)) - 1.57) / .42) ** 2)) if m else .600
    cuff_t = ARM_LEN - (.110 if m else .190); g = top(sex, .030, cuff_t, hem, (.128, .086, .154), .012 if m else .004, gap, arm_r=.034); O = g.outer; w.add(g, 0, 3600)
    if m:
        c0 = np.degrees(np.arctan2(gap(np.array([.47]))[0] + .004, .17)); ang = np.linspace(c0, 360 - c0, 90); hy = hem(turn(np.radians(ang))); w.add(tape(O, around(O, hy + .006, ang), .0085, .0055, WRAP, step=.023, sink=.012, toward=(0, -1, 0)), 7); w.add(stitch(O, around(O, hy + .022, ang)), T)
    else:  # หญิงผูกชายเสื้อเป็นปมด้านหน้า
        w.add(tape(O, open_ring(g, gap, .604), .0085, .0055, WRAP, step=.023, sink=.012, toward=(0, -1, 0)), 7); c = face(O, 0., .622)[0] + [0, 0, .012]
        w.add(join(cord([c + [-.008, .012, 0], c + [.008, -.012, .002]], .026, sides=12), both(cord(curve([c + [.008, .004, 0], c + [.034, .020, -.002], c + [.062, .014, -.016]], 6), [.020, .030, .022], sides=10, squash=.75), cord(curve([c + [.004, -.010, .002], c + [.022, -.042, .004], c + [.034, -.074, 0]], 6), [.016, .025, .024], sides=10, squash=.5))), 0)
    # สาบหน้า กระดุม รังดุม
    y0, y1 = (.500, 1.085) if m else (.655, 1.085); w.add(both(tape(O, front_edge(g, lambda y: gap(y) + .0125, y0, y1), .0165, .0070, WRAP, step=.026, sink=.014, toward=(-1, 0, 0))), 0); S = grow(O, .0068); w.add(both(stitch(S, front_edge(g, lambda y: gap(y) + .0245, y0, y1 - .02))), T)
    by = np.linspace(y0 + .055, 1.02, 6 if m else 5); w.add(join(*[button(S, face(S, gap(y) + .012, y), .0095, .0075) for y in by]), T); w.add(join(*[tape(S, face(S, -(gap(y) + np.linspace(.004, .020, 5)), y), .0024, .0028, WELT, step=.008) for y in by]), 5)
    # กระเป๋าอก: ชายสองข้างมีฝา หญิงข้างเดียว เสียบปากกา
    px = .148 if m else .126; at = face(O, px, .925); shape = rrect(.040, .042, .010) * (1 if m else .9); pocket = patch(O, at, shape, .0080); Q = grow(O, .0078); seam = stitch(Q, _outline(Q, at, shape * .82), True, dash=.011, gap=.008)
    if m:
        w.add(both(pocket), 7); w.add(both(seam), T); f_ = poly([(-.044, .016), (.044, .016), (.044, -.010), (0, -.025), (-.044, -.010)], .006); w.add(both(patch(Q, snap(Q, at + [0, .036, 0]), f_, .0080)), 0); w.add(both(button(Q, snap(Q, at + [0, .025, 0]), .0085, .0130)), T)
    else: w.add(pocket, 7); w.add(seam, T); w.add(cord([at[0] + [.010, .058, .010], at[0] + [.010, .020, .009]], .0055), 6)
    # แขนพับทบ เห็นด้านในผ้า และแถบกระดุมรั้งแขน
    w.add(both(tape(O, on_sleeve(O, cuff_t - .006, RING[::2]), .034, .0125, WRAP, True, step=.023, sink=.014, toward=D)), 12); C = grow(O, .0120); w.add(both(tape(C, on_sleeve(C, cuff_t - .026, RING[::2]), .0125, .0060, closed=True, step=.026)), 7)
    w.add(both(tape(O, on_sleeve(O, np.linspace(cuff_t - .115, cuff_t - .030, 8), 50.), .0095, .0060, step=.014)), 7); w.add(both(button(O, on_sleeve(O, cuff_t - .108, 50.), .0085, .0105)), T)
    # บ่าหลัง จีบกล่องกลางหลัง และหูแขวน
    bx = np.linspace(-1, 1, 25) * (.215 if m else .190); by_ = face(O, bx, 1.030 - .3 * bx ** 2, -1); w.add(tape(O, by_, .0042, .0045, WELT, step=.023), 7); w.add(stitch(O, by_ - [0, .012, 0]), T); low = .53 if m else .66
    w.add(join(*[tape(O, face(O, x, np.linspace(1.020, low, 24), -1), .0036, .0042, WELT, step=.026) for x in (-.022, .022)]), 7); w.add(cord(curve(np.vstack([face(O, 0., 1.036, -1), face(O, 0., 1.010, -1) - [0, 0, .014], face(O, 0., .990, -1)]), 5), .0055), 7)
    w.add(both(stitch(O, on_sleeve(O, .036, np.linspace(-95, 95, 24)))), 7)
    line = open_rim(g, gap); u = np.abs(np.linspace(-1, 1, len(line))); tip = np.stack([-.004 * np.sign(line[:, 0]) * u ** 6, -.034 * u ** 5, 0 * u], 1); w.add(fold_collar(O, line, .040 - .022 * u ** 2, .046 + .020 * u ** 4, tip, .010), 0)
    # กางเกงทำงาน เข็มขัด บูต
    leg = trousers(sex, .024, .624, .012, .010, .0045); L = leg.outer; w.add(leg, 2, 2900, h=.0084); gusset(w, sex, 2, .024); belt(w, sex, leg, 5, 6, 9, .602, loops=(28, 72, 118, 160) if m else ()); slant_pockets(w, sex, leg, 10, 9, .550, .462); back_pockets(w, sex, leg, 9, 10, .455, flap=6)
    w.add(stitch(L, np.vstack([face(L, .020, np.linspace(.572, .470, 8)), face(L, .004, .455)])), 10); w.add(both(stitch(L, on_leg(L, sex, np.linspace(.42, .07, 20), 68.))), 10); leg_ring(w, sex, leg, 9, .034, .024, .0095)
    if m: at = on_leg(L, sex, .150, 6.); K = rrect(.046, .062, .012); w.add(both(patch(L, at, K, .0050)), 9); N_ = grow(L, .0048); w.add(both(stitch(N_, _outline(N_, at, K * .86), True)), 10)
    shoes(w, sex, 3, 4, 10, 5, 6, tongue=5, toe=None if not m else 3, top=.012, tongue_up=.012, rows=5, r=.018, sole_h=.040, logo='panel', lugs=True, sock=10, sock_top=.050, heel=.014); return w
