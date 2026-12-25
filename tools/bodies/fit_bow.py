"""ชุดนักธนู: เสื้อสองชั้น เสื้อหนังร้อยเชือก ฮู้ดกับผ้าคลุมใบไม้ กระบอกลูกธนู บูตร้อยเชือก"""
from ranged_kit import *

MAIN, TAN, CREAM, DEEP, GOLD, DARK, PANTS, RED, WOOD, LEAF, STEEL, GEM = range(12)
QUIVER = np.array([.085, .640, -.335]), np.array([-.150, 1.110, -.292])  # ก้น ปาก

def quiver(w):
    """กระบอกลูกธนูสะพายหลัง ลูกธนูมีก้าน บาก และขนสามใบ"""
    lo, hi = (-.38, .52, -.48), (.36, 1.46, -.12); q0, q1 = QUIVER; u = (q1 - q0) / np.linalg.norm(q1 - q0); L = np.linalg.norm(q1 - q0)
    side = np.cross(u, [0, 0, 1]); side /= np.linalg.norm(side); out = np.cross(side, u); out = out if out[2] < 0 else -out
    at = lambda t, a=0, r=0: q0 + u * t + (side * np.sin(a) + out * np.cos(a)) * r
    put = dict(lo=lo, hi=hi, sym=False, rigid='chest')
    w.add(minus(cone(q0, q1, .052, .063), cone(q0 + u * L * .55, q1 + u * .12, .045, .053), k=.006), TAN, 1300, **put, h=.0076)
    hoops = [cone(at(t), at(t + d), .059 + .011 * t / L, .059 + .011 * (t + d) / L) for t, d in ((-.012, .040), (.150, .012), (.330, .012), (L - .055, .050))]
    hollow_ = cone(q0 + u * L * .55, q1 + u * .12, .046, .054); w.add(minus(union(*hoops), hollow_, k=.005), DARK, 1500, **put, h=.0068)
    w.add(union(*[ball(at(t, a, .064), .0085) for t in (L - .030, .010) for a in (-1.1, -.37, .37, 1.1)], leaf(at(.185, 0, .054), at(.315, 0, .062), .026, .0065, out)), GOLD, 620, **put, h=.0052)
    w.add(union(*[tube([at(t, s, .058) for t in np.linspace(.03, L - .06, 8)], .0045) for s in (1.45, -1.45)]), CREAM, 420, **put, h=.0050)
    shafts, red, pale = [], [], []
    for i, (dx, dz, lift, spin) in enumerate(((.000, .020, .075, .2), (.030, -.004, .050, 1.0), (-.030, .002, .062, .6), (.014, -.030, .040, 1.5), (-.018, -.030, .085, .0))):
        o = q1 - u * .10 + side * dx + out * dz; end = o + u * (.10 + lift + .085)
        shafts += [cone(o, end, .0068, .0068), cone(end, end + u * .012, .0095, .0085)]
        for k in range(3):
            a = spin + k * 2.094; n = side * np.cos(a) + out * np.sin(a); m = np.stack([np.cross(u, n), u, n], 1)
            (pale if i % 2 else red).append(box(o + u * (.085 + lift + .040) + n * .015, (.0036, .034, .0145), .0034, m))
    put['h'] = .0050; w.add(union(*shafts), WOOD, 620, **put); w.add(union(*red), RED, 900, **put); w.add(union(*pale), CREAM, 650, **put)

def pouch(w, g, turn, y, size, weigh, slot, trim):
    """กระเป๋าคาดเข็มขัด: ตัวป่อง ฝาพับ ขอบ และกระดุม"""
    q, way = around(g, turn, y); m = facing_out(way); a, b, c = size; q = q + way * (c * .55)
    box_ = (q - .11, q + .11); put = dict(lo=box_[0], hi=box_[1], sym=False, weigh=stick(weigh, q))
    w.add(placed(rounded(size, .016, .008), q, m), slot, 620, **put, h=.0062)
    lid = lambda p: smax2(rounded((a + .005, b * .62, c + .012), .016, .008)(p - np.array([0, b * .52, 0])), -(p[:, 1] + .012 - .20 * np.abs(p[:, 0])), .006)
    w.add(placed(lid, q, m), trim, 520, **put, h=.0058)
    w.add(placed(ball((0, .004, c + .020), (.011, .011, .008)), q, m), GOLD, 90, **put, h=.0045)

def bow(sex):
    man = sex == 'm'; k = 1 if man else .9
    w = wear('bow', sex, tone('#3f8a50', 'cloth', 0, 'main'), tone('#9a6236', 'leather'), tone('#f1e6cf', 'cloth'), tone('#28563a', 'cloth', 0, 'deep'), tone('#e3ab48', 'gold'), tone('#553725', 'leather'),
             tone('#75644f', 'cloth'), tone('#dd4f38', 'satin'), tone('#b98650', 'wood'), tone('#a9cf6a', 'satin'), tone('#cdd4e0', 'steel'), tone('#7df0a8', 'gem', .35))
    # ใน: เสื้อเชิ้ตคอเปิด หญิงแขนพอง ชายแขนตรง
    puff = (lambda p: .020) if man else (lambda p: .020 + .022 * ease(.02, .12, (np.abs(p) * [1, 0, 0] + p * [0, 1, 1] - SHOULDER) @ D) * ease(UPPER + .06, .16, (np.abs(p) * [1, 0, 0] + p * [0, 1, 1] - SHOULDER) @ D) * (np.abs(p[:, 0]) > .24))
    under = cloth(shirt_base(sex), puff, above(.60), sleeve(sex, ARM_LEN - .05), below(1.24), holes=[ball(NECK, (.115, .085, .14))]); w.add(under, CREAM, 3300)
    w.add(neck_stand(sex, .013, 1.150, .030, .112), CREAM, 500, (-.2, 1.05, -.2), (.2, 1.25, .2), .0070)
    # เสื้อตัวนอกแขนสั้น คอวีขลิบอ่อน ชายสองชั้น
    neck_v = vee(.90, 1.12, .066 * k, .010); arm_t = .105 if man else .020
    coat = vest(sex, .040, .62, neck_v, arm=arm_t); w.add(coat, MAIN, 3000)
    w.add(facing(coat, neck_v, lambda y: .017 + y * 0, .97, 1.17, .009), LEAF, 700, h=.0066)
    w.add(sleeve_rim(coat, sex, arm_t), LEAF, 900, h=.0066)
    rows = [(.700, WAIST[sex] + .036, .160), (.58, .246, .190), (.45, .282, .222), (.37, .298, .240)] if man else [(.700, WAIST[sex] + .036, .158), (.58, .250, .192), (.45, .298, .236), (.35, .330, .266)]
    sway = skirt_weights(); hem = rows[-1][0]; outer = bell_skirt(rows, 7 if man else 10, .024, sex=sex, gap=.044)
    vent = lambda p: np.where(p[:, 2] > -.02, (.006 + .040 * ease(.56, hem - .02, p[:, 1]) - np.abs(p[:, 0] - .02)) if man else (.010 + .135 * ease(.60, hem - .02, p[:, 1]) - np.abs(p[:, 0])), -1)  # ชายผ่าหน้าแคบ หญิงผ่ากลางบาน
    w.add(cut(outer, vent), MAIN, 3600, h=.0085, weigh=sway); w.add(skirt_edge(outer, hem - .008, hem + .020, .008, vent), LEAF, 1700, weigh=sway, h=.0072)
    low = bell_skirt([(y - .055 * (i > 1), a - .018, b - .018) for i, (y, a, b) in enumerate(rows)], 7 if man else 10, .018, sex=sex, gap=.024); w.add(low, DEEP, 3000, h=.0085, weigh=sway); w.add(skirt_edge(low, hem - .062, hem - .044, .006), GOLD, 1300, weigh=sway, h=.0070)
    # เสื้อหนังรัดตัว ร้อยเชือกหน้า ขอบหนังเข้ม ตะเข็บหลัง
    top = 1.000 if man else .945; gap = lambda y: .018 + .055 * np.clip((y - .80) / .20, 0, 1.5) * k
    jerkin = vest(sex, .051, .672, gap, arm=-.020); jerkin = cut(jerkin, lambda p: p[:, 1] - top + .55 * np.clip(np.abs(p[:, 0]) - .10, 0, 1) * (-1 if man else .35), k=.010)
    jerkin.outer = cut(grow(shirt_base(sex), .051)); w.add(jerkin, TAN, 2600, h=.0078)
    lip = lambda p: np.maximum(np.abs(p[:, 0]) - gap(p[:, 1]) - .016, .01 - p[:, 2])
    rim = lambda p: np.minimum(lip(p), top - .015 - p[:, 1] + (-.55 if man else .19) * -np.clip(np.abs(p[:, 0]) - .10, 0, 1))
    w.add(cut(lambda p: jerkin(p) - .0065, lambda p: rim(p), k=.006), DARK, 1700, h=.0066)
    ropes, eyes = laces(jerkin, np.linspace(.90 if man else .885, .735, 5), .036); w.add(ropes, CREAM, 1300, h=.0050); w.add(eyes, GOLD, 420, h=.0050)
    w.add(union(*[seam(jerkin.outer, [(s, .70), (s * .94, .84), (s * .9, top - .05)], .0055) for s in (150, 210, 62, -62)]), DARK, 900, sym=False, h=.0056)
    # เข็มขัด หัวเข็มขัด กระเป๋า มีดพก
    belt = cut(shell(trunk(sex), .0, .073), below(.700), above(.652), k=.010); w.add(belt, DARK, 1300, h=.0074); face_ = grow(trunk(sex), .073)
    c = front(face_, 0, .676); ring_ = minus(box(c + [0, 0, .004], (.036, .032, .010), .010), box(c + [0, 0, .004], (.020, .017, .05), .006), k=.004)
    w.add(union(ring_, box(c + [.012, 0, .010], (.022, .0055, .006), .004)), GOLD, 420, h=.0052); w.add(union(*[ball(cast(face_, (0, .676, 0), (np.sin(np.radians(a)), 0, np.cos(np.radians(a)))), .0085) for a in (38, 52, -38, -52, 128, 142, -128, -142)]), GOLD, 420, h=.0050)
    skirt_top = union(face_, outer.outer); pouch(w, skirt_top, 74, .612, (.038, .040, .022), sway, TAN, DARK); pouch(w, skirt_top, -66, .616, (.030, .034, .020), sway, DARK, TAN)
    q, way = around(skirt_top, -98, .60); m = facing_out(way, 14); put = dict(lo=q - .16, hi=q + .16, sym=False, weigh=stick(sway, q)); q = q + way * .016
    w.add(placed(union(cone((0, .020, 0), (0, -.080, 0), .021, .011), box((0, .030, 0), (.026, .010, .016), .006), k=.004), q, m), DARK, 420, **put, h=.0058); w.add(placed(union(cone((0, .045, 0), (0, .085, 0), .012, .013), ball((0, .100, 0), .016)), q, m), WOOD, 260, **put, h=.0055)
    # สายสะพายพร้อมหัวเข็มขัดเล็ก
    along = lambda p: p[:, 0] * .72 + (p[:, 1] - .86) * .69
    strap = cut(shell(jerkin.outer, -.012, .013), lambda p: np.abs(along(p)) - .019, above(.690), below(1.13), sleeve(sex, -.012), k=.007); w.add(strap, DARK, 1500, sym=False, h=.0070)
    b = front(grow(jerkin.outer, .013), -.105, .97); m = facing_out(np.array([-.35, 0, 1]), -46); w.add(placed(minus(box((0, 0, 0), (.027, .020, .008), .007), box((0, 0, 0), (.015, .010, .03), .004), k=.003), b, m), GOLD, 260, sym=False, rigid='chest', h=.0050)
    # ฮู้ด ผ้าคลุม เข็มกลัดใบไม้กับโซ่
    cloak, trim, veins = leaf_cape(.36 if man else .30, 1.12, .165 * k, .300 if man else .285, -.190, -.262); span = dict(weigh=cape_weights, lo=(-.42, .24, -.50), hi=(.42, 1.20, .10))
    w.add(cloak, DEEP, 2600, **span); w.add(trim, LEAF, 1700, **span, h=.0074); w.add(veins, LEAF, 1500, **span, h=.0062)
    hood = hood_down(sex, .050); w.add(hood, DEEP, 2200, (-.32, .85, -.36), (.32, 1.35, .24)); mouth = ball((0, 1.27, -.015), (.112 * k, .13, .125))
    w.add(cut(grow(hood, .006), lambda p: np.abs(mouth(p) - .006) - .011, below(1.215), k=.006), LEAF, 1000, (-.32, 1.0, -.30), (.32, 1.30, .24), .0066)
    w.add(tube([back(hood, 0, y) for y in np.linspace(1.12, .93, 9)], .0068), LEAF, 220, h=.0056)
    pin = on(coat, 0, 1.075, .030); w.add(union(mirror(leaf(pin + [.004, -.006, 0], pin + [.062, .022, -.012], .022, .007, (0, 0, 1))), leaf(pin + [0, .010, .002], pin + [0, -.062, .002], .020, .007, (0, 0, 1)), ball(pin, (.018, .018, .010))), GOLD, 760, h=.0052)
    w.add(ball(pin + [0, 0, .010], (.0125, .0125, .009)), GEM, 160, h=.0045)
    quiver(w)
    # ปลอกแขน: แขนที่ถือคันธนู (ขวา) ยาวมีแผ่นรองสาย อีกข้างสั้น
    long_, short_ = on_arm(sex, .034, UPPER + .045, ARM_LEN - .020), on_arm(sex, .030, UPPER + .125, ARM_LEN - .020); right, left = (lambda p: p[:, 0]), (lambda p: -p[:, 0])
    for f, s, a, name in ((long_, right, UPPER + .045, 'r'), (short_, left, UPPER + .125, 'l')):
        g = cut(f, s); g.solid = cut(f.solid, s); w.add(g, TAN, 1100, sym=False, h=.0074); n = (a + .012, ARM_LEN - .040) if name == 'l' else (a + .012, a + .105, ARM_LEN - .040)
        w.add(cut(union(*[cuff(f, t - .009, t + .009, .007) for t in n]), s, k=.004), DARK, 900, sym=False, h=.0062)
    arm = H.arm(sex); up = np.array(H.BACKHAND); plate = cut(shell(mirror(arm), .028, .044), lambda p: p[:, 0], lambda p: (np.hypot(((p * [-1, 1, 1] - SHOULDER) @ D - UPPER - .150) / .085, p[:, 2] / .040) - 1) * .036, lambda p: -((p * [-1, 1, 1] - SHOULDER) @ up), k=.008)
    w.add(plate, DARK, 600, sym=False, h=.0064); a, b = SHOULDER + D * (UPPER + .095) + up * .098 * k, SHOULDER + D * (UPPER + .215) + up * .088 * k; w.add(leaf(a * [-1, 1, 1], b * [-1, 1, 1], .022, .010, up * [-1, 1, 1]), GOLD, 300, sym=False, h=.0052)
    half_gloves(w, sex, DARK, ARM_LEN - .05)
    # ขา: กางเกง สนับเข่า บูตร้อยเชือก ปากพับ
    w.add(pants(sex, .021, .672, .03), PANTS, 3000); w.add(knee_pad(sex, .032), TAN, 700, h=.0070)
    top_ = .040 if man else .065; shoe(w, sex, TAN, DARK, top=top_, r=.020, sole_h=.040, toe=DARK); w.add(mirror(boot_laces(sex, top_, .024)), CREAM, 1300, (-.36, H.FLOOR, -.05), (.36, top_ + .06, .36), .0054)
    shin = mirror(H.leg(sex)); drop = lambda p: p[:, 1] - top_ - .030; w.add(cut(shell(shin, .010, .040), drop, lambda p: top_ - .028 - .030 * np.clip(p[:, 2] / .08, -1, 1) - p[:, 1], k=.010), DARK, 1300, (-.36, top_ - .10, -.22), (.36, top_ + .08, .22), .0076)
    return budget(w, 47400)
