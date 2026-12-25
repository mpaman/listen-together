"""ชุดสูทและงานปาร์ตี้ (เครื่องเย็บอยู่ใน party_kit.py)"""
import numpy as np
from party_kit import *

__all__ = ['suit', 'gown', 'glam']

# ---------- สูทสามชิ้น ----------
def suit(sex):
    man = sex == 'm'; s = 1 if man else .88
    NAVY, SHIRT, WINE, VEST, GOLD, SOLE, SHOE, LAPEL, SEAM, WINE2, LINING = range(11)
    w = Tailor('suit', sex, tone('#2f3a63', 'cloth'), tone('#fbf8f2', 'cloth'), tone('#a82648', 'satin'), tone('#7384b0', 'cloth', 0, None, 'pin', '#8f9ec4', .026, .12), tone('#e4b04c', 'gold'),
               tone('#1b1a22', 'plastic'), tone('#6b3322', 'leather'), tone('#232b4d', 'satin'), tone('#1c2340', 'cloth'), tone('#d8587a', 'satin'), tone('#c98a9c', 'satin'))
    # เชิ้ตกับปกพับ
    under = blouse(sex, .010, None, .60, (.112, .085, .14), .0); w.add(under, SHIRT, 1500)
    w.sew(SHIRT, fold_collar(under, sex, .100, 1.170, .16, [(.052, 1.050, .16), (.098, 1.088, .12), (.142, 1.140, .03), (.120, 1.150, -.09), (0, 1.140, -.13)], .030))
    w.sew(SHIRT, wrap(under.outer, drape(under.outer, [(0, y) for y in np.linspace(.86, 1.10, 10)]), .012, .0035, .006, False))
    # กั๊กสองแหลม
    hem = lambda p: .572 - .034 * np.clip(1 - np.abs(np.abs(p[:, 0]) - .050) / .050, 0, 1) * (p[:, 2] > 0)
    v = vee(.84, 1.10, .085 * s); waist = cloth(shirt_base(sex), .024, lambda p: hem(p) - p[:, 1], sleeve(sex, -.02), below(1.24), holes=[ball(NECK, (.150, .100, .175)), lambda p: np.maximum(np.abs(p[:, 0]) - v(p[:, 1]), .01 - p[:, 2])])
    w.add(waist, VEST, 1800); g = waist.outer
    rim = [(v(y) + .001, y) for y in np.linspace(1.10, .85, 12)]; w.sew(LAPEL, pair(wrap(g, drape(g, rim), .0065, .0045, .034, False)))
    w.sew(LAPEL, wrap(g, drape(g, [(0, y) for y in np.linspace(.845, .575, 10)]), .0030, .0024, .006, False))
    pts = smooth_line([(.004, .574, 0), (.050, .538, 0), (.100, .572, 0), (.150, .574, 0)], 16)[:, :2]; w.sew(LAPEL, pair(wrap(g, drape(g, pts), .0055, .0040, .036, False)))
    ys = (.800, .740, .680, .620); w.sew(GOLD, dots(g, [(.012, y) for y in ys], .0105)); w.sew(SOLE, eyelets(g, [(.012, y) for y in ys], .0105))
    # เสื้อนอก
    drop = .06 * s; gap = lambda y: .012 + .125 * np.clip((y - .76) / .36, 0, 1) + drop * np.clip((.70 - y) / .22, 0, 1) ** 1.5
    nip = None if man else (lambda p: -.004 * np.exp(-((p[:, 1] - .74) / .07) ** 2) + .010 * ease(.62, .50, p[:, 1]) * ease(.44, .36, np.abs(p[:, 0])))
    low = .470 if man else .490; coat = blouse(sex, .038, ARM_LEN - .036, low, (.150, .090, .17), .008, open_w=gap, extra=nip); c = coat.outer; w.add(coat, NAVY, 4400)
    w.sew(NAVY, wrap(c, open_hem(c, low + .006, gap(low + .006) + .003, 46), .0080, .0036, .046, False))
    w.sew(NAVY, pair(wrap(c, drape(c, [(gap(y) + .002, y) for y in np.linspace(low + .006, 1.10, 20)]), .0065, .0030, .050, False)))
    w.sew(NAVY, pair(wrap(c, round_arm(c, ARM_LEN - .042), .0070, .0034, .040)))
    # ปกเทเลอร์: แผ่นล่างปลายแหลม ปกบนแยกเป็นรอยบาก
    peak = 1.050 if man else 1.075
    left = [(gap(y) - .002, y) for y in (.775, .84, .92, .99, 1.040)]; right = [(gap(.775) + .006, .775), (gap(.84) + .034 * s, .84), (gap(.92) + .056 * s, .92), (gap(.99) + (.066 if man else .076) * s, .99), (gap(1.04) + (.072 if man else .082) * s, peak)]
    w.sew(LAPEL, pair(patch(face(c), left, right, .0130, .007, 7, 3, .006)))
    w.sew(LAPEL, fold_collar(coat, sex, .128, 1.170, .85, [(.178, 1.066, .12), (.196, 1.110, .06), (.176, 1.150, -.03), (.115, 1.150, -.12), (0, 1.140, -.155)], .034, .009, lift=True))
    w.sew(GOLD, dots(c, [(gap(1.0) + .040 * s, 1.0)], .0055, off=.014))
    # กระดุม กระเป๋า ผ้าเช็ดหน้า
    if man: w.sew(GOLD, dots(c, [(.0, .735)], .0150, off=.003)); w.sew(SOLE, eyelets(c, [(0, .735)], .024))
    else:
        w.sew(GOLD, dots(c, [(q * .044, y) for q in (1, -1) for y in (.735, .675)], .0125))
        w.sew(SOLE, eyelets(c, [(q * .044, y) for q in (1, -1) for y in (.735, .675)], .0125))
    w.sew(NAVY, pair(patch(face(c), [(.088 * s, .574), (.086 * s, .612)], [(.158 * s, .580), (.160 * s, .618)], .0075, .005))); w.sew(SEAM, pair(wrap(c, drape(c, [(x * s, .615 + (x - .086) * .08) for x in np.linspace(.084, .162, 6)]), .0040, .0085, .004, False)))
    px = .160 if man else .152
    w.sew(SEAM, patch(face(c), [(px - .026, .944), (px - .026, .964)], [(px + .026, .950), (px + .026, .970)], .0060, .004))
    for x, h_ in ((-.013, .032), (.001, .042), (.014, .030)): w.sew(WINE if x == .001 else SHIRT, patch(face(c), [(px + x - .011, .960), (px + x, .966 + h_)], [(px + x + .012, .962), (px + x + .002, .966 + h_)], .0050 + (x == .001) * .002, .003, 2, 1))
    # แขน: กระดุมปลายแขนสามเม็ด รอยผ่า · ไหล่กับหลังมีตะเข็บ ชายหลังผ่าเหลื่อม
    af = arm_face(c, 2.6); q, n = af(np.array([(ARM_LEN - .062 - .022 * i, .0) for i in range(3)])); w.sew(GOLD, pair(*[button(a + b * .001, b, .0085) for a, b in zip(q, n)]))
    q, n = af(np.array([(t, .018) for t in np.linspace(ARM_LEN - .125, ARM_LEN - .040, 6)])); w.sew(SEAM, pair(strip(q, n, .0024, .0020, .004)))
    w.sew(SEAM, stitch(c, [(0, .62), (0, .80), (0, 1.0), (0, 1.13)], -1), pair(stitch(c, [(.100 * s, .52), (.092 * s, .74), (.125 * s, .93), (.185 * s, 1.03)], -1)))
    w.sew(NAVY, patch(face(c, -1), [(-.003, low + .004), (-.003, .640)], [(.052, low + .004), (.020, .640)], .0065, .004, 3)); w.sew(SEAM, wrap(c, drape(c, [(-.004, y) for y in np.linspace(low + .004, .64, 8)], -1), .0030, .0030, .010, False))
    if not man:  # สายคาดหลังเข้าเอว
        w.sew(NAVY, patch(face(c, -1), [(-.070, .700), (-.070, .735)], [(.070, .700), (.070, .735)], .0080, .005, 2, 6)); w.sew(GOLD, dots(c, [(q * .052, .7175) for q in (1, -1)], .0105, -1, .008))
    w.sew(SHIRT, pair(wrap(under.outer, round_arm(under.outer, ARM_LEN - .024), .0190, .0075, .016))); q, n = arm_face(under.outer, -np.pi / 2)(np.array([(ARM_LEN - .020, .0)])); w.sew(GOLD, pair(button(q[0] + n[0] * .008, n[0], .0085)))
    # คอ: ผู้ชายเนกไทกับที่หนีบ ผู้หญิงโบผ้า
    f = lambda p: np.minimum(under.outer(p), waist(p))
    if man:
        ys = np.array([1.072, 1.045, 1.00, .95, .90, .865, .846]); p = drape(f, [(0, y) for y in ys]) + [0, 0, .004]
        w.sew(WINE, strip(smooth_line(p, 16), Z, np.interp(np.linspace(0, 1, 16), np.linspace(0, 1, 7), [.012, .016, .021, .025, .028, .018, .002]), .0065, .006))
        k = drape(f, [(0, 1.100), (0, 1.066)]) + [0, 0, .008]; w.sew(WINE, strip(np.linspace(k[0], k[1], 6), Z, [.022, .024, .022, .019, .016, .012], [.006, .011, .013, .012, .010, .006], .012))
        for y in (1.018, .975, .932, .889): a = drape(f, [(-.026, y - .010), (.026, y + .012)]); z = drape(f, [(0, y)])[0, 2] + .0104; w.sew(WINE2, strip(np.linspace([-.0195, y - .009, z], [.0195, y + .009, z], 4), Z, .0042, .0018, .002))
        c0 = drape(f, [(0, .952)])[0] + [0, 0, .013]; w.sew(GOLD, strip(np.linspace(c0 - [.031, 0, .001], c0 + [.031, 0, -.001], 4), Z, .0046, .0030, .003))
    else:
        k = drape(f, [(0, 1.082)])[0] + [0, 0, .010]; w.sew(WINE, bow(k, .074, .030, Z, Y, .015, .25)); d = lambda x, y: drape(f, [(x, y)])[0] + [0, 0, .010]
        w.sew(WINE, tail([k, d(.020, 1.03), d(.024, .97), d(.020, .915)], .010, .019), tail([k, d(-.018, 1.035), d(-.026, .985), d(-.030, .945)], .010, .019)); w.sew(GOLD, bead(k + [0, 0, .024], (.009, .009, .005), 12, 6))
    # กางเกงรีดกลีบ พับปลายขา
    end = -.142; leg = slacks(sex, .020, .64, end, .008 if man else .002, .0075); w.add(leg, NAVY, 3200); l = leg.outer
    w.sew(NAVY, pair(wrap(l, round_leg(l, sex, end + .022), .0215, .0060, .030))); w.sew(SEAM, pair(wrap(l, round_leg(l, sex, end + .046), .0024, .0020, .006)))
    w.sew(SEAM, pair(patch(leg_face(l, sex, 1.15), [(-.004, .400), (.004, .47)], [(.002, .400), (.010, .47)], .0030, .002, 2, 1)))
    if man: dress_shoe(w, sex, SHOE, SOLE, lace=SHIRT, trim=SOLE)
    else:
        f = dress_shoe(w, sex, SHOE, SOLE, heel=.052, trim=SOLE); w.sew(SHOE, pair(wrap(f, over_foot(f, .052, .55, np.pi - .55), .0150, .0062, .008, closed=False)))
        t = over_foot(f, .052, 1.18, np.pi - 1.18, 7); w.sew(GOLD, pair(strip(t + gradient(f, t) * .0085, gradient(f, t), .0042, .0032, .003)))
    return w

# ---------- งานราตรี: หญิงเดรสสองชั้น ชายโค้ตยาวทรงเจ้าชาย สีชุดเดียวกัน ----------
BERRY, ROSE, GOLD, PEARL, CREAM, SEQUIN, SOLE, DEEP = range(8)
def gala(sex): return Tailor('gown', sex, tone('#8a2a5c', 'velvet'), tone('#e08fb4', 'satin'), tone('#f0c061', 'gold'), tone('#fdeef4', 'gem', .10), tone('#fff4ee', 'satin'),
                             tone('#7a2352', 'satin', 0, None, 'sequin', '#ff9ec4', .026, .3), tone('#5a3a2c', 'leather'), tone('#64193f', 'satin'))
def scallops(g, y, count, amp, n=None, half=.0034, out=.0040):
    """ลายปักโค้งรอบชายกระโปรง"""
    n = n or count * 7; a = np.linspace(0, 2 * np.pi, n, endpoint=False); o = np.stack([np.sin(a), 0 * a, np.cos(a)], 1); c = np.zeros((n, 3)) + [0, 0, -.004]; c[:, 1] = y + amp * np.abs(np.cos(a * count / 2))
    p = ray(g, c, o) + o * .0055; return strip(p, o, half, out, .004, True), o[int(n / count / 2)::int(n / count)] * .007 + ray(g, np.c_[0 * a, np.full(n, y - amp * .15), 0 * a - .004], o)[int(n / count / 2)::int(n / count)]
def gown(sex): return prince() if sex == 'm' else dress()
def dress():
    sex = 'f'; w = gala(sex); hole = ball((0, 1.185, .040), (.128, .098, .165)); puff = lambda p: .026 * np.sin(np.pi * np.clip(((np.abs(p) * [1, 0, 0] + p * [0, 1, 1] - SHOULDER) @ D + .02) / .150, 0, 1)) * (np.abs(p[:, 0]) > .19)
    top = cloth(shirt_base(sex), lambda p: .014 + puff(p), above(.62), sleeve(sex, .122), below(1.24), holes=[hole]); w.add(top, BERRY, 3000); g = top.outer
    # คอ: ขอบซาตินกับมุก หน้าอกแผงเลื่อม แขนตุ๊กตารัดปลาย
    w.sew(ROSE, wrap(g, neck_edge(g, hole, 38), .0085, .0060, .020)); w.sew(GOLD, wrap(g, neck_edge(g, ball((0, 1.185, .040), (.142, .112, .182)), 40), .0026, .0030, .006))
    w.sew(SEQUIN, patch(face(g), [(-.034, .725), (-.052, .86), (-.074, 1.010)], [(.034, .725), (.052, .86), (.074, 1.010)], .0055, .004, 6, 4)); w.sew(GOLD, pair(wrap(g, drape(g, smooth_line([(.036, .722, 0), (.054, .86, 0), (.077, 1.014, 0)], 12)[:, :2]), .0036, .0066, .006, False)), wrap(g, drape(g, [(x, 1.014 - .012 * np.cos(x / .077 * 1.57)) for x in np.linspace(-.077, .077, 11)]), .0036, .0066, .006, False))
    ring = round_arm(g, .118, 26); w.sew(ROSE, pair(wrap(g, ring, .0095, .0050, .022))); w.sew(CREAM, pair(ruffle(ring + D * .006, gradient(g, ring), D, .020, 13, .0040, .005, 3)))
    # กระโปรง: ชั้นในชมพูปักทอง ชั้นนอกกำมะหยี่ผ่าหน้า ลูกไม้โผล่ใต้ชาย
    rows = [(.710, .172, .130), (.60, .224, .170), (.45, .296, .228), (.25, .362, .288), (.02, .420, .340), (-.10, .445, .360)]
    full = skirt(rows, 9, .030, sex=sex, gap=.020, bare=.30); k = full.outer; w.hidden.append(full.solid); ys = [.700, .665, .62, .56, .48, .39, .29, .18, .07, -.03, -.095]
    w.sew(ROSE, sheet(skirt_rows(k, ys, 60), .010, True), weigh=flare_weights)
    hem = skirt_rows(k, [-.078], 108)[:, 0]; o = unit(hem * [1, 0, 1]); w.sew(CREAM, ruffle(hem - o * .012, o, -Y, .050, 27, .0065, .0055, 3), weigh=flare_weights)
    line_, spots = scallops(k, -.060, 18, .030); w.sew(GOLD, line_, wrap(k, skirt_rows(k, [-.092], 60)[:, 0], .0050, .0040, .013), weigh=flare_weights); w.sew(PEARL, beads(spots, .0075, 7, 5), weigh=flare_weights)
    part = lambda y: .10 + .62 * ease(.70, .05, y); ys = [.700, .665, .62, .56, .49, .41, .33, .24, .16, .085]; over = skirt_rows(k, ys, 50, .014, part, lambda a, y: .010 * ease(.6, .1, y) * np.cos(a * 12))
    w.sew(BERRY, sheet(over, .009), weigh=flare_weights); rim = np.vstack([over[0, 1:-1], over[:, -1], over[-1, 1:-1][::-1]]); up = unit(rim * [1, 0, 1] + [0, .15, 0]); rim = even(rim, 96); up = unit(rim * [1, 0, 1])
    w.sew(GOLD, strip(rim, up, .0058, .0085, .0085), weigh=flare_weights)
    q = over[[5, 11, 17, 22, 27, 32, 38, 44], -2] ; w.sew(ROSE, *[star(tangent_at(k, p), np.zeros(2), .026, .3, 5, .55, .0235) for p in q], weigh=flare_weights); w.sew(PEARL, beads(q + unit(q * [1, 0, 1]) * .024, .0075, 7, 5), weigh=flare_weights)
    # ผ้าคาดเอวจับจีบ โบใหญ่ด้านหลัง เข็มกลัดด้านหน้า
    both = lambda p: np.minimum(g(p), k(p) - .017); w.sew(ROSE, *pleats(both, .650, .728, 4, .008, 40)); c = drape(both, [(0, .690)])[0]; w.sew(GOLD, lathe([(1e-5, .012), (.012, .012), (.017, .009), (.021, .009), (.023, .0)], c + [0, 0, .011], Z, 14)); w.sew(PEARL, bead(c + [0, 0, .023], (.011, .011, .007), 10, 6))
    z = drape(both, [(0, .69)], -1)[0]; mid = middle_weights(sex); w.sew(ROSE, bow(z - [0, 0, .012], .140, .056, -Z, Y, .021, .10), weigh=mid); w.sew(DEEP, bow(z - [0, 0, .012], .140, .056, -Z, Y, .021, .10, fold=True), weigh=mid)
    b = lambda x, y, lift=.030: drape(k, [(x, y)], -1)[0] - [0, 0, lift]; w.sew(ROSE, pair(tail([z - [0, .01, .020], b(.030, .60), b(.055, .47), b(.075, .30)], .012, .034, -Z)), weigh=flare_weights); w.sew(GOLD, bead(z - [0, 0, .036], (.012, .012, .006), 10, 6), weigh=mid)
    # เครื่องประดับ
    p = necklace(sex, 1.148, .030, 28); w.sew(PEARL, beads(p, .0088, 7, 5)); w.sew(GOLD, bead(p[0] - [0, .018, -.006], (.010, .013, .006), 8, 6)); arm = mirror(H.arm(sex))
    w.sew(PEARL, pair(beads(round_arm(arm, ARM_LEN - .040, 14) , .0085, 6, 4))); w.sew(GOLD, pair(wrap(arm, round_arm(arm, ARM_LEN - .058, 24), .0045, .0050, .004)))
    s = .9; f = dress_shoe(w, sex, CREAM, GOLD, top=H.FLOOR + .088, r=.013, heel=.050, trim=GOLD, seams=False); sk = grow(mirror(H.foot(sex, False)), .004)
    w.sew(CREAM, pair(wrap(sk, over_foot(sk, .012, -.1, np.pi + .1, 18, .040), .0085, .0060, .010, False))); t = over_foot(f, .098 * s, np.pi / 2, 1.6, 2)[0]; n = gradient(f, t[None])[0]; w.sew(ROSE, pair(bow(t + n * .004, .034, .013, n, unit(np.cross(n, X)[None])[0], .007, small=True))); return w
def prince():
    sex = 'm'; w = gala(sex)
    under = blouse(sex, .010, None, .60, (.112, .085, .14), .0); w.add(under, CREAM, 1300); vest_ = vest(sex, .022, .560, vee(.94, 1.12, .060)); w.add(vest_, ROSE, 1500); g = vest_.outer
    w.sew(GOLD, pair(wrap(g, drape(g, [(.002 + .060 * np.clip((y - .94) / .18, 0, 1.6), y) for y in np.linspace(1.12, .945, 10)]), .0050, .0045, .030, False)), wrap(g, drape(g, [(0, y) for y in np.linspace(.94, .575, 9)]), .0026, .0024, .006, False))
    ys = (.905, .845, .785, .725); w.sew(PEARL, dots(g, [(.012, y) for y in ys], .0100)); w.sew(GOLD, *[stitch(g, [(q * .020, y), (q * .042, y + .010), (q * .060, y)], n=6, r=.0030) for y in ys for q in (1, -1)])
    # โค้ตกำมะหยี่ คอตั้ง ชายยาวถึงเข่าเป็นกระโปรงผ่าหน้า
    gap = lambda y: .062 + .060 * np.clip((y - .80) / .30, 0, 1) ** 1.3 - .012 * np.exp(-((y - .72) / .06) ** 2); coat = blouse(sex, .036, ARM_LEN - .050, .630, (.150, .090, .17), .0, open_w=gap); w.add(coat, BERRY, 2800); c = coat.outer
    rows = [(.705, .224, .172), (.60, .262, .200), (.45, .310, .246), (.30, .350, .290), (.16, .376, .318)]; tail_ = skirt(rows, 8, .034, sex=sex, gap=.040); k = tail_.outer; both = lambda p: np.minimum(c(p), k(p) - .016)
    part = lambda y: .30 + .26 * ease(.68, .20, y); ys = [.700, .655, .60, .53, .45, .37, .285, .205]; over = skirt_rows(k, ys, 48, 0., part, lambda a, y: .012 * ease(.700, .655, y) + .008 * ease(.6, .2, y) * np.cos(a * 14)); w.sew(BERRY, sheet(over, .012), weigh=flare_weights)
    inner = skirt_rows(k, ys[2:], 40, -.0010, lambda y: part(y) + .02, lambda a, y: .008 * ease(.6, .2, y) * np.cos(a * 14)); w.sew(ROSE, sheet(inner, .006), weigh=flare_weights)
    rim = np.vstack([over[0, 1:-1], over[:, -1], over[-1, 1:-1][::-1]]); rim = even(rim, 72); w.sew(GOLD, strip(rim, unit(rim * [1, 0, 1]), .0062, .0105, .0105), weigh=flare_weights)
    y0 = .250; a = np.linspace(part(y0) + .10, 2 * np.pi - part(y0) - .10, 73); o = np.stack([np.sin(a), 0 * a, np.cos(a)], 1); q = ray(k, np.c_[0 * a, y0 + .020 * np.abs(np.sin(np.linspace(0, 12 * np.pi, 73))), 0 * a - .004], o); q = q + o * (.008 * ease(.6, .2, q[:, 1]) * np.cos(a * 14) + .0195)[:, None]
    w.sew(GOLD, strip(q, o, .0036, .0038, .004), weigh=flare_weights); w.sew(PEARL, beads(q[3::6] + o[3::6] * .002, .0070, 6, 4), weigh=flare_weights)
    e = drape(c, [(gap(y) + .002, y) for y in np.linspace(.675, 1.10, 13)]); w.sew(GOLD, pair(wrap(c, e, .0080, .0050, .048, False))); w.sew(GOLD, pair(stitch(c, [(gap(y) + .030 + .012 * np.sin(i * 1.9), y) for i, y in enumerate(np.linspace(.74, 1.06, 9))], n=20, r=.0032)))
    w.sew(GOLD, pair(dots(c, [(gap(y) + .030, y) for y in (.78, .86, .94, 1.02)], .0105)))
    w.sew(BERRY, neck_band(sex, .118, 1.128, 1.196, .72, .014, .016)); rows = around(lambda t: np.stack([neckline(t, .72, .118, 1.199)] * 2), 13)[:, 0]; w.sew(GOLD, strip(rows, Y, .0095, .0035, .004))
    # ระบายคอสามชั้นกับเข็มกลัด
    f = lambda p: np.minimum(under.outer(p), vest_(p))
    for i, (y, h) in enumerate(((1.082, .034), (1.050, .040), (1.012, .046))):
        x = np.linspace(-h, h, 21); p = np.stack([x, y - .10 * np.abs(x), np.full(21, drape(f, [(0, y)])[0, 2] + .017 + .004 * (2 - i)) - 3.2 * x ** 2], 1); w.sew(CREAM, ruffle(p, Z, unit(np.array([[0, -1, .16]]))[0], .050, 5, .0060, .0055, 4, False))
    k0 = drape(f, [(0, 1.092)])[0] + [0, 0, .032]; w.sew(GOLD, lathe([(1e-5, .010), (.010, .010), (.014, .007), (.019, .007), (.021, 0)], k0, Z, 14)); w.sew(DEEP, bead(k0 + [0, 0, .010], (.0105, .0105, .007), 10, 6)); w.sew(CREAM, neck_band(sex, .098, 1.125, 1.180, 0, .012))
    # แขนพับปลายกว้าง ลูกไม้ข้อมือ
    w.sew(DEEP, pair(wrap(c, round_arm(c, ARM_LEN - .082, 30), .0330, .0085, .040))); w.sew(GOLD, pair(wrap(c, round_arm(c, ARM_LEN - .116, 26), .0050, .0120, .006), wrap(c, round_arm(c, ARM_LEN - .050, 26), .0046, .0115, .040)))
    q, n = arm_face(c, 2.5)(np.array([(ARM_LEN - .098, .0), (ARM_LEN - .068, .0)])); w.sew(PEARL, pair(*[button(a + b * .009, b, .0095) for a, b in zip(q, n)])); r0 = round_arm(under.outer, ARM_LEN - .046, 39); w.sew(CREAM, pair(ruffle(r0, gradient(under.outer, r0), D, .042, 13, .0065, .0055, 3)))
    # เอวผ้าคาด หลังมีตะเข็บ กระดุมคู่ และชายผ่าหลัง
    w.sew(DEEP, *[wrap(both, round_body(both, y, 40, start=.36, stop=2 * np.pi - .36), .0125, .006 + .003 * (i % 2), .040, False) for i, y in enumerate((.648, .670, .692))])
    w.sew(DEEP, stitch(c, [(0, .72), (0, .95), (0, 1.13)], -1), pair(stitch(c, [(.085, .72), (.110, .92), (.185, 1.03)], -1))); w.sew(GOLD, dots(both, [(q * .062, .670) for q in (1, -1)], .0125, -1, .010))
    p = skirt_rows(k, [.63, .55, .46, .37, .29, .22], 60)[30]; w.sew(DEEP, strip(p - [0, 0, .010], -Z, .0036, .0040, .004), weigh=flare_weights); w.sew(GOLD, pair(stitch(c, [(.150, 1.055), (.172, 1.095), (.215, 1.110)], n=8, r=.0045)))
    leg = slacks(sex, .016, .62, .02); w.add(leg, CREAM, 1500); foot = shoe_form(sex, .020, .075)[1]; f = dress_shoe(w, sex, SOLE, DEEP, r=.020, top=.075, heel=.046, trim=GOLD); w.sew(DEEP, pair(wrap(f, circle(f, leg_at(sex, .052), Z, X, 28), .0200, .0060, .010)))
    b = ray(f, leg_at(sex, .052)[None], Z)[0]; w.sew(GOLD, pair(lathe([(1e-5, .006), (.011, .006), (.014, 0)], b + [0, 0, .006], Z, 10))); w.sew(DEEP, pair(wrap(f, over_foot(f, .030, .15, np.pi - .15, 14), .0100, .0050, .008, closed=False))); t = over_foot(f, .030, np.pi / 2, 1.6, 2)[0]; n = gradient(f, t[None])[0]; w.sew(GOLD, pair(buckle(t + n * .006, .015, .013, n, unit(np.cross(n, X)[None])[0], .0032, .003))); return w

# ---------- ค็อกเทล ----------
def glam(sex):
    man = sex == 'm'; s = 1 if man else .88; SEQ, WHITE, PINK, GOLD_, BLACK, PATENT, SATIN, IVORY, DEEP_ = range(9)
    w = Tailor('glam', sex, tone('#1f2f5e', 'satin', 0, None, 'sequin', '#8fd0ff', .024, .3), tone('#fbf8f2', 'satin'), tone('#ff6f91', 'satin'), tone('#efbf5a', 'gold'), tone('#26273a', 'cloth'), tone('#20202c', 'plastic'), tone('#141c3d', 'satin'), tone('#f7efe0', 'leather'), tone('#c93f66', 'satin'))
    top = blouse(sex, .020, None, .59, (.110, .085, .14), .0, extra=lambda p: .010 * np.exp(-(((np.abs(p) * [1, 0, 0] + p * [0, 1, 1] - SHOULDER) @ D - ARM_LEN + .085) / .040) ** 2) * (np.abs(p[:, 0]) > .3)); w.add(top, WHITE, 3000); t = top.outer
    w.sew(WHITE, fold_collar(top, sex, .102, 1.172, .14, [(.050, 1.066, .16), (.092, 1.092, .12), (.138, 1.140, .03), (.120, 1.150, -.09), (0, 1.140, -.13)], .032))
    w.sew(WHITE, pair(*[stitch(t, [(x, .84), (x, .95), (x, 1.055)], r=.0034, n=8) for x in (.016, .034)])); w.sew(GOLD_, dots(t, [(0, .95), (0, 1.01)], .0075))
    # กั๊กเลื่อม: ปกโค้งซาติน ขอบวงแขน กระดุม กระเป๋า สายนาฬิกา
    v = vee(.80, 1.10, .100 * s, .004); arm_t = -.02; waist = vest(sex, .036, .600, v, arm=arm_t, holes=[ball(NECK, (.150, .10, .175))]); w.add(waist, SEQ, 2700); g = waist.outer; w.sew(SATIN, wrap(g, neck_edge(g, ball(NECK, (.150, .10, .175)), 26, .95), .0065, .0045, .046, False))
    w.sew(SATIN, pair(patch(face(g), [(v(y) - .003, y) for y in (.795, .87, .95, 1.03, 1.10)], [(v(.795) + .006, .795), (v(.87) + .034 * s, .87), (v(.95) + .048 * s, .95), (v(1.03) + .050 * s, 1.03), (v(1.10) + .034 * s, 1.115)], .0090, .006, 7, 2)))
    w.sew(SATIN, pair(wrap(g, drape(g, [(v(y), y) for y in np.linspace(1.10, .65, 18)]), .0050, .0045, .046, False))); hole = armhole(g, sex, arm_t); w.sew(SATIN, pair(wrap(g, hole, .0080, .0046, .040)))
    ys = (.775, .728, .681); w.sew(GOLD_, dots(g, [(.016, y) for y in ys], .0115)); w.sew(PATENT, eyelets(g, [(.016, y) for y in ys], .0115)); w.sew(SATIN, pair(patch(face(g), [(.080 * s, .742), (.080 * s, .758)], [(.128 * s, .750), (.128 * s, .766)], .0055, .004)))
    if man:
        x = np.linspace(.020, .100, 12); p = drape(g, np.c_[x, .728 - .030 * np.sin((x - .020) / .080 * np.pi) + .020 * (x - .020) / .080]); w.sew(GOLD_, beads(p + gradient(g, p) * .005, (.0052, .0036, .0036), 6, 4))
    w.sew(SATIN, stitch(g, [(0, .66), (0, .88), (0, 1.12)], -1), patch(face(g, -1), [(-.072, .720), (-.072, .750)], [(.072, .720), (.072, .750)], .0060, .004, 2, 6)); b = drape(g, [(0, .735)], -1)[0]; w.sew(GOLD_, buckle(b - [0, 0, .008], .021, .020, -Z, Y, .0040, .0035))
    # โบ กั้นแขน กระดุมข้อมือ
    k = drape(t, [(0, 1.090)])[0] + [0, 0, .018]; b = (k, .078 if man else .066, .032, Z, Y, .0165); w.sew(PINK, bow(*b)); w.sew(DEEP_, bow(*b, fold=True))
    w.sew(PATENT, pair(wrap(t, round_arm(t, .165, 28), .0095, .0050, .010))); q, n = arm_face(t, 2.6)(np.array([(.165, 0)])); w.sew(GOLD_, pair(patch(arm_face(t, 2.6), [(.152, -.009), (.178, -.009)], [(.152, .009), (.178, .009)], .0075, .003)))
    w.sew(WHITE, pair(wrap(t, round_arm(t, ARM_LEN - .032, 30), .0260, .0070, .020))); w.sew(SATIN, pair(wrap(t, round_arm(t, ARM_LEN - .060, 28), .0024, .0085, .004))); q, n = arm_face(t, -np.pi / 2)(np.array([(ARM_LEN - .030, 0)])); w.sew(GOLD_, pair(button(q[0] + n[0] * .008, n[0], .0115)))
    # กางเกงแถบซาติน ผ้าคาดจับจีบ
    end = -.140; leg = slacks(sex, .020, .62, end, .010 if man else .004, .007); w.add(leg, BLACK, 3200); l = leg.outer; ys = np.linspace(end + .004, .50, 8); w.sew(SATIN if man else GOLD_, pair(patch(leg_face(l, sex, np.pi / 2), [(-.012, y) for y in ys], [(.012, y) for y in ys], .0040, .003, 14, 1)))
    w.sew(BLACK, pair(wrap(l, round_leg(l, sex, end + .010), .0120, .0036, .026))); both = lambda p: np.minimum(waist.outer(p), l(p))
    if not man:  # ชายระบายสั้นใต้เอว
        sk = skirt([(.640, .206, .160), (.56, .262, .200), (.46, .318, .246), (.42, .336, .262)], 10, .034, sex=sex); k_ = sk.outer; both = lambda p: np.minimum(np.minimum(waist.outer(p), l(p)), k_(p) - .018)
        for lo, hi, push, slot in ((.425, .625, .0, PINK), (.490, .635, .016, SEQ)):
            r = skirt_rows(k_, np.linspace(hi, lo, 5), 50, push, None, lambda a, y: .012 * ease(.62, .46, y) * np.cos(a * 10)); w.sew(slot, sheet(r, .008, True), weigh=flare_weights); w.sew(GOLD_ if slot == SEQ else WHITE, strip(r[:, -1], unit(r[:, -1] * [1, 0, 1]), .0034, .0065, .0065, True), weigh=flare_weights)
    w.sew(PINK, *pleats(both, .586, .664, 4 if man else 3, .010, 38))
    if man: c = drape(both, [(0, .625)], -1)[0]; w.sew(PATENT, patch(face(both, -1), [(-.022, .588), (-.022, .662)], [(.022, .588), (.022, .662)], .0170, .004)); w.sew(GOLD_, buckle(c - [0, 0, .019], .017, .015, -Z, Y, .0036, .0035))
    else:
        c = circle(both, (0, .625, 0), Z, X, 2, start=2.45, stop=2.5)[0]; o = unit((c * [1, 0, 1])[None])[0]; h_ = lambda p: H.weights(p * [.6, 1, 1], sex); w.sew(PINK, bow(c + o * .016, .110, .046, o, Y, .019, .15), weigh=h_); w.sew(DEEP_, bow(c + o * .016, .110, .046, o, Y, .019, .15, fold=True), weigh=h_)
        d = lambda y, da, lift: circle(k_, (0, y, 0), Z, X, 2, start=2.45 + da, stop=2.6 + da)[0] + o * lift; w.sew(PINK, tail([c + o * .02, d(.55, .02, .040), d(.46, .10, .046), d(.37, .16, .040)], .012, .028, o), tail([c + o * .02, d(.55, -.06, .040), d(.47, -.16, .046), d(.40, -.22, .040)], .012, .026, o), weigh=flare_weights)
    dress_shoe(w, sex, PATENT, GOLD_, r=.016, heel=.044 if man else .054, lace=IVORY if man else None, cap=IVORY, trim=SATIN)
    return w
