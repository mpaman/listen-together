"""ชุดเทศกาลและชุดนอน (เครื่องเย็บอยู่ใน party_kit.py)"""
import numpy as np
from party_kit import *

__all__ = ['santa', 'songkran', 'pajama']

# ---------- คริสต์มาส: ชายโค้ตซานต้า หญิงโค้ตบานกับผ้าคลุมไหล่และถุงเท้าลาย ----------
def holly(w, at, green, berry, r=.046):
    leaf = lambda a: (lambda uv: at(uv @ np.array([[np.cos(a), np.sin(a)], [-np.sin(a), np.cos(a)]]))); k = np.linspace(0, 1, 6); half = np.array([.001, .30, .24, .38, .22, .001]) * r
    for a in (.75, -.75): w.sew(green, patch(leaf(a + np.pi / 2 * 0), np.c_[-half, k * r * 1.7 + .004], np.c_[half, k * r * 1.7 + .004], .0070, .003, 6, 1))
    p, n = at(np.array([(-.012, .0), (.012, .001), (0, -.017)])); w.sew(berry, beads(p + n * .010, .0125, 8, 6))
def santa(sex):
    man = sex == 'm'; s = 1 if man else .88; RED, FUR, BELT, GOLD, BOOT, GREEN, BERRY, SEAM, SOLE, SOCK = range(10)
    w = Tailor('santa', sex, tone('#c9282f', 'velvet'), tone('#fffaf2', 'fleece'), tone('#2a2226', 'leather'), tone('#efbf5a', 'gold'), tone('#6a4433', 'leather'), tone('#2f7a4d', 'knit'), tone('#f0484f', 'gem', .08), tone('#8f1a24', 'satin'), tone('#1d181b', 'rubber'),
               tone('#fff7ec', 'knit', 0, None, 'hoop', '#d8343c', .062, .5)); w.pack.meta['gloves'] = True
    low = .455 if man else .560; coat = blouse(sex, .034, ARM_LEN - .020, low, (.105, .070, .13), .018 if man else .0); w.add(coat, RED, 3800); c = coat.outer; at = face(c)
    # ขนรอบคอ สาบหน้า ปลายแขน
    neck = np.array([neckline(k, 0, .128 * s, 1.166, dip=.040) for k in np.linspace(0, 2, 41)[:-1]])
    for _ in range(6): neck = neck + (gradient(c, neck) * .6 + Y * .4) * np.maximum(.010 - c(neck), 0)[:, None]  # บ่าสูงกว่าคอหน้า ขนต้องลอยเหนือบ่า
    w.sew(FUR, strip(neck, unit(neck * [1, 0, 1] + [0, .10, 0]), .034, .030, None, True, .18, 7))
    w.sew(FUR, pair(fur(c, round_arm(c, ARM_LEN - .046, 24), .034, .022, seed=11))); front_low = .490 if man else .690
    w.sew(FUR, fur(c, drape(c, [(0, y) for y in np.linspace(front_low, 1.095, 26)]), .023, .019, False, seed=5))
    # เข็มขัด หัวใหญ่ หูร้อย รูเข็มขัด
    y0 = .687; skirt_ = None
    if not man:
        skirt_ = skirt([(.700, .174, .134), (.60, .246, .192), (.48, .312, .252), (.35, .350, .292)], 8, .030, sex=sex, gap=.030, bare=.42); k = skirt_.outer; w.hidden.append(skirt_.solid)
        rows = skirt_rows(k, [.705, .665, .61, .55, .48, .415, .35], 54, 0., None, lambda a, y: .010 * ease(.700, .655, y)); w.sew(RED, sheet(rows, .010, True), weigh=flare_weights); hem = skirt_rows(k, [.352], 62)[:, 0]; w.sew(FUR, fur(k, hem, .030, .021, up=unit(hem * [1, 0, 1])), weigh=flare_weights)
        rows = skirt_rows(k, np.linspace(.655, .37, 9), 28)[0]; w.sew(FUR, fur(k, rows, .021, .021, False), weigh=flare_weights); q = skirt_rows(k, [.425], 14)[:, 0]; w.sew(GOLD, *[bloom(tangent_at(k, p), np.zeros(2), .021, 6, .3, .0085, .55, 2) for p in q[1:]], weigh=flare_weights)
    both = c if man else (lambda p: np.minimum(c(p), k(p) - .014)); ring = round_body(both, y0, 52); u = gradient(both, ring); ring = ring + u * (.014 * np.exp(-(ring[:, 0] / .032) ** 2) * (ring[:, 2] > 0))[:, None]
    w.sew(BELT, strip(ring, u, .031, .010, .045, True)); w.sew(SEAM, *[strip(ring + u * .0095 + Y * q, u, .0020, .0022, .003, True) for q in (.024, -.024)]); b = np.array([0, y0, ring[0, 2] + .013])
    w.sew(GOLD, buckle(b, .050, .043, Z, Y, .0100, .0085)); w.sew(GOLD, *[button(ring[i] + u[i] * .010, u[i], .0062) for i in (4, 5, 6, 46, 47, 48)])
    for i in (10, 19, 33, 42): p = ring[i] + u[i] * .012 + Y * np.linspace(-.042, .042, 6)[:, None]; w.sew(RED, strip(p, u[i], .0125, .0050, .018))
    # กระดุมไม้ กระเป๋าฝาขน เข็มกลัดฮอลลี่ ไม้เท้าลูกกวาด
    p = drape(c, [(0, y) for y in ((1.00, .895, .79) if man else (.96, .85, .765))]); w.sew(GREEN if not man else BELT, *[button(q + [0, 0, .021], Z, .0165) for q in p])
    if man:
        fur(c, hem := round_body(c, .478, 60), .032, .024); w.sew(FUR, fur(c, hem, .032, .024)); w.sew(RED, pair(panel_box(at, .070, .158, .528, .604, .0100, .010))); w.sew(SEAM, pair(stitch(c, [(.078, .600), (.078, .536), (.114, .526), (.150, .536), (.150, .600)], n=16, r=.0105, half=.0022))); w.sew(FUR, pair(fur(c, drape(c, [(x, .606) for x in np.linspace(.066, .162, 6)]), .0165, .019, False)))
        q = drape(c, [(-.118, .60)])[0] + [0, 0, .016]; cane = q + np.array([(0, -.03, 0), (0, .02, .002), (0, .062, .004), (-.008, .082, .006), (-.026, .090, .008), (-.042, .080, .010), (-.046, .062, .010)]); cane = smooth_line(cane, 19); w.sew(FUR, cord(cane, .0100)); w.sew(BERRY, *[cord(cane[i:i + 2] + (cane[i + 1] - cane[i]) * [[.15], [-.15]], .0112) for i in range(4, 18, 3)])
        holly(w, lambda uv: at(uv + [.112, .965]), GREEN, BERRY)
        w.sew(SEAM, stitch(c, [(0, .74), (0, .95), (0, 1.13)], -1), pair(stitch(c, [(.0, 1.02), (.10, 1.02), (.19, 1.045)], -1, n=12))); w.sew(RED, patch(face(c, -1), [(-.026, .74), (-.018, 1.018)], [(.026, .74), (.018, 1.018)], .0060, .005, 5, 2)); w.sew(BELT, dots(c, [(q * .060, .770) for q in (1, -1)], .0130, -1))
    else:  # ผ้าคลุมไหล่ขอบขน ผูกโบเขียว
        # ยิงจากกลางอกออกไปรอบตัว ผ้าคลุมจึงพาดทับต้นแขน ไม่มุดหายเข้าแขน
        a = np.linspace(0, 2 * np.pi, 64, endpoint=False); low_ = .13 + .36 * np.abs(np.cos(a)) ** 1.2; o = (0, 1.125, -.006)
        rows = np.stack([ray(c, np.tile(o, (64, 1)), np.stack([np.sin(a), .42 + (-low_ - .42) * k, np.cos(a)], 1), .6) for k in np.linspace(0, 1, 7)], 1); rows = (np.roll(rows, 1, 0) + 2 * rows + np.roll(rows, -1, 0)) / 4
        flat_ = out_of(c, rows.reshape(-1, 3), .014).reshape(rows.shape); w.sew(RED, sheet(flat_, .010, True)); e = flat_[:, -1]; w.sew(FUR, strip(e, unit(gradient(c, e)), .024, .019, None, True, .20, 9)); o = tuple(flat_[0, 3] + [0, .004, .030])
        w.sew(GREEN, bow(o, .078, .034, unit(np.array([[0, .2, 1.]]))[0], Y, .016, .2)); w.sew(GOLD, pair(bead(np.array(o) + [.018, -.052, .012], .0150, 10, 7))); w.sew(GREEN, pair(cord(np.array(o) + np.array([(0, 0, .004), (.010, -.020, .012), (.018, -.040, .012)]), .0042)))
        q = flat_[[27, 32, 37], 4]; w.sew(GOLD, *[bloom(tangent_at(c, p), np.zeros(2), .022, 6, .3, .024, .55, 2) for p in q]); w.sew(RED, bow(drape(both, [(0, y0)], -1)[0] - [0, 0, .014], .085, .036, -Z, Y, .017), weigh=middle_weights(sex))
    # ถุงมือไหมพรม กางเกง บูตขอบขนมีสายรัด
    gloves(w, sex, GREEN, .010, ARM_LEN - .070); leg = slacks(sex, .024, .600, .040, .004) if man else slacks(sex, .010, .60, .02, 0, 0, .0); w.add(leg, RED if man else SOCK, 2200)
    top = .050 if man else .085; f = dress_shoe(w, sex, BOOT, SOLE, r=.034 if man else .026, top=top, heel=.050, sole_h=.030, trim=SOLE, seams=man); at_ = leg_at(sex, top - .004); w.sew(FUR, pair(fur(f, circle(f, at_, Z, X, 22), .029, .017, seed=17)))
    ank = lambda p: f(p); r0 = circle(ank, (.166, H.ANKLE[1] - .012, -.012), unit(np.array([[0, .42, 1.]]))[0], X, 24); w.sew(BELT, pair(wrap(f, r0, .0110, .0055, .010))); q = r0[4]; n = gradient(f, q[None])[0]; w.sew(GOLD, pair(buckle(q + n * .008, .0165, .0150, n, unit(np.cross(n, np.cross(Y, n))[None])[0], .0036, .0032)))
    if not man: q = circle(f, leg_at(sex, top - .045), Z, X, 24)[3]; n = gradient(f, q[None])[0]; w.sew(GREEN, pair(bow(q + n * .006, .032, .014, n, Y, .007, small=True)))
    return w

def piping(f, leaf, s, r, lift=.012):
    """กุ๊นขอบปก เดินตามจุดเดียวกับ fold_collar"""
    e = smooth_line(np.array(leaf) * [s, 1, 1], 14)
    for _ in range(6): e = e - gradient(f, e) * (f(e) - lift)[:, None]
    return cord(e, r)
# ---------- สงกรานต์ ----------
def songkran(sex):
    man = sex == 'm'; s = 1 if man else .88; SHIRT, PETAL, SHORT, SOLE, STRAP, GOLDEN, PINK, JASMINE, LEAF, CHECK, POUCH, SEAM, NUT = range(13)
    w = Tailor('songkran', sex, tone('#ff8a3d', 'cloth'), tone('#fff3d6', 'cloth'), tone('#2f9fb5', 'cloth'), tone('#fdf6e6', 'rubber'), tone('#1f7f96', 'rubber'), tone('#ffd23f', 'fleece'), tone('#ff5f7e', 'cloth'), tone('#fffdf5', 'cloth'), tone('#3f9d63', 'cloth'),
               tone('#d8433f', 'cloth', 0, None, 'plaid', '#fff3d6', .042, .30), tone('#9fe3f2', 'gem', .05), tone('#dd6c22', 'cloth'), tone('#7a4a2b', 'plastic'))
    gap = lambda y: .10 * s * np.clip((y - .985) / .13, 0, 1); hem = .470 if man else .505; top = blouse(sex, .030, .165, hem, (.125, .100, .16), .022, open_w=gap); w.add(top, SHIRT, 3800); c = top.outer; at = face(c)
    leaf = [(.098, .985, .15), (.150, 1.050, .10), (.186, 1.125, .02), (.130, 1.145, -.12), (0, 1.135, -.155)]; w.sew(SHIRT, fold_collar(top, sex, .116, 1.168, .52, leaf, .034, .008, lift=True)); w.sew(PETAL, pair(piping(c, leaf, s, .0042))); w.sew(SEAM, pair(wrap(c, drape(c, [(gap(y) + .002, y) for y in np.linspace(.99, 1.09, 8)]), .0060, .0035, .044, False)))
    w.sew(SHIRT, wrap(c, drape(c, [(0, y) for y in np.linspace(hem + .006, .985, 14)]), .0165, .0040, .008, False)); w.sew(SEAM, pair(stitch(c, [(.0135, hem + .012), (.0135, .75), (.0135, .97)], r=.0056, half=.0016)))
    ys = np.linspace(.935, hem + .085, 5); w.sew(NUT, dots(c, [(0, y) for y in ys], .0115, off=.004)); w.sew(PETAL, eyelets(c, [(0, y) for y in ys], .0150))
    w.sew(SHIRT, wrap(c, round_body(c, hem + .010, 56), .0125, .0040, .036), pair(wrap(c, round_arm(c, .156, 28), .0130, .0050, .040))); w.sew(SEAM, wrap(c, round_body(c, hem + .025, 52), .0016, .0030, .004), pair(wrap(c, round_arm(c, .141, 26), .0016, .0036, .004)))
    # ชายผ่าข้าง กระเป๋าอก ตะเข็บหลัง
    side = lambda y, da: circle(c, (0, y, 0), Z, X, 2, start=np.pi / 2 + da, stop=2)[0]; w.sew(SEAM, pair(*[wrap(c, np.array([side(y, q * .13 * (hem + .085 - y) / .085) for y in np.linspace(hem, hem + .085, 6)]), .0038, .0062, .008, False) for q in (1, -1)]))
    px = .118 * s; w.sew(SHIRT, panel_box(at, px - .040, px + .040, .800, .876, .0085, .010)); w.sew(SEAM, wrap(c, drape(c, [(x, .866) for x in np.linspace(px - .038, px + .038, 5)]), .0036, .0100, .004, False)); w.sew(SEAM, stitch(c, [(-.19 * s, 1.055), (0, 1.030), (.19 * s, 1.055)], -1, n=14), stitch(c, [(0, hem + .03), (0, .8), (0, 1.03)], -1))
    # ดอกชบาปะจริงทั่วตัว ลายไม่ยืด
    skip = lambda p: (p[:, 1] > hem + .055) & (p[:, 1] < 1.10) & (np.abs(p[:, 0]) + 10 * (p[:, 2] < 0) > .045) & ((p[:, 1] < .95) | (np.abs(p[:, 0]) > .17) | (p[:, 2] < -.02)) & (((p * [np.sign(p[:, 0]).mean() * 0 + 1, 1, 1] - SHOULDER) @ D < .115) | (np.abs(p[:, 0]) < .2))
    arm_ok = lambda p: ((np.abs(p) * [1, 0, 0] + p * [0, 1, 1] - SHOULDER) @ D < .118) | (np.abs(p[:, 0]) < .20)
    spots = scatter(c, lambda p: skip(p) & arm_ok(p), .112, (-.42, hem, -.26), (.42, 1.12, .28), 4, 14000); rnd = np.random.RandomState(2)
    for i, p in enumerate(spots):
        f = tangent_at(c, p); a = rnd.uniform(0, 6.28); kind = PINK if i % 4 == 0 else PETAL; w.sew(kind, bloom(f, np.zeros(2), .037 if i % 3 else .031, 5, a, .0046)); w.sew(GOLDEN, bloom(f, np.zeros(2), .0100, 3, a, .0072, .1, 2))
        if i % 2 == 0: w.sew(LEAF, bloom(f, .040 * np.array([np.cos(a + .63), np.sin(a + .63)]), .0150, 2, a + .63, .0040, .62, 4))
    # พวงมาลัยดาวเรืองสลับกุหลาบ มีอุบะมะลิ
    lei = smooth_line([(0, .935, .20), (.082 * s, .968, .18), (.138 * s, 1.052, .12), (.150 * s, 1.14, .01), (.098 * s, 1.135, -.13), (0, 1.110, -.17), (-.098 * s, 1.135, -.13), (-.150 * s, 1.14, .01), (-.138 * s, 1.052, .12), (-.082 * s, .968, .18)], 26, True)
    for _ in range(5): lei = lei - gradient(c, lei) * (c(lei) - .024)[:, None]
    for i, p in enumerate(lei): w.sew(GOLDEN if i % 3 else PINK, pom(p, .0245 if i % 3 else .0225, 9, 6))
    m = (lei + np.roll(lei, -1, 0)) / 2; w.sew(JASMINE, beads(m + gradient(c, m) * .014, .0088, 6, 4)); o = drape(c, [(0, .885)])[0] + [0, 0, .016]; w.sew(PINK, pom(o + [0, .012, .004], .019, 9, 6))
    for x in (-.013, 0, .013): w.sew(JASMINE, beads([o + [x * (1 + .3 * j), -.012 - .015 * j, .002] for j in range(4)], .0078, 6, 4)); w.sew(LEAF, bead(o + [x * 2.2, -.074, .002], (.0065, .010, .0065), 6, 4))
    leg = slacks(sex, .032, .61, .205, .020, 0, .002); w.add(leg, SHORT, 2700); l = leg.outer; lf = lambda a: leg_face(l, sex, a)
    if man:  # ผ้าขาวม้าคาดเอว ชายห้อยข้าง
        w.sew(CHECK, *pleats(c, .600, .690, 3, .010, 44)); q = circle(c, (0, .645, 0), Z, X, 2, start=.62, stop=1)[0]; n = gradient(c, q[None])[0]; w.sew(CHECK, bead(q + n * .014, (.026, .028, .022), 10, 7)); d = lambda y, a, h: circle(lambda p: np.minimum(c(p), l(p)), (0, y, 0), Z, X, 2, start=a, stop=a + .1)[0] + n * h
        w.sew(CHECK, tail([q + n * .016, d(.57, .66, .018), d(.49, .72, .018), d(.39, .74, .018)], .015, .034, n, .007), tail([q + n * .012, d(.58, .50, .014), d(.51, .42, .015), d(.44, .38, .016)], .015, .030, n, .007), weigh=flare_weights)
    else:  # ซองกันน้ำสะพายเฉียง โบผูกชายเสื้อ
        e1 = unit(np.array([[.33, -.47, 0]]))[0]; loop = circle(c, (.004, .885, 0), Z, e1, 54); loop = loop + gradient(c, loop) * .004; w.sew(STRAP, strip(loop, gradient(c, loop), .0085, .0042, .003, True)); q = circle(c, (0, .640, 0), Z, X, 2, start=.92, stop=1)[0]; n = gradient(c, q[None])[0]; tan = unit(np.cross(Y, n)[None])[0]
        w.sew(POUCH, strip(np.array([q + n * .017 + Y * y for y in (.030, .0, -.045, -.075)]), n, [.034, .036, .036, .034], .013, .012)); w.sew(STRAP, strip(np.array([q + n * .017 + Y * .032 + tan * x for x in (-.034, 0, .034)]), n, .0085, .0165, .014)); w.sew(GOLDEN, bloom(lambda uv: (q + n * .031 + uv[:, :1] * tan + uv[:, 1:] * Y - Y * .020, np.repeat(n[None], len(uv), 0)), np.zeros(2), .020, 5, .3, .003)); w.sew(JASMINE, button(q + n * .034 + Y * .032, n, .0075))
        q = drape(c, [(0, hem + .028)])[0] + [0, 0, .010]; w.sew(SHIRT, bow(q, .085, .036, Z, Y, .017, .3)); w.sew(SEAM, bow(q, .085, .036, Z, Y, .017, .3, fold=True)); g = lambda p: np.minimum(c(p), l(p)); d = lambda x, y: drape(g, [(x, y)])[0] + [0, 0, .012]; w.sew(SHIRT, pair(tail([q, d(.030, hem - .02), d(.050, hem - .075)], .010, .022)))
    # กางเกงขาสั้น: ขอบพับ กระเป๋าข้าง แถบข้าง เชือกรูด
    w.sew(SHORT, pair(wrap(l, round_leg(l, sex, .226, 34), .0190, .0050, .036))); w.sew(PETAL, pair(wrap(l, round_leg(l, sex, .248, 32), .0030, .0034, .005))); w.sew(STRAP, pair(patch(lf(np.pi / 2), [(-.011, y) for y in (.252, .33, .41, .48)], [(.011, y) for y in (.252, .33, .41, .48)], .0042, .003, 5, 1)))
    w.sew(SHORT, pair(patch(lf(np.pi * .80), [(-.034, .285), (-.034, .375)], [(.034, .285), (.034, .375)], .0085, .005))); w.sew(STRAP, pair(patch(lf(np.pi * .80), [(-.037, .358), (-.037, .384)], [(.037, .358), (.037, .384)], .0125, .004))); q, n = lf(np.pi * .80)(np.array([(0, .366)])); w.sew(PETAL, pair(button(q[0] + n[0] * .0125, n[0], .0085)))
    w.sew(STRAP, pair(wrap(l, lf(.95)(np.array([(.010 - .16 * (y - .35), y) for y in np.linspace(.35, .47, 7)]))[0], .0030, .0034, .005, False)))
    if man: d = lambda x, y: drape(l, [(x, y)])[0] + [0, 0, .006]; w.sew(PETAL, pair(cord(smooth_line([d(.012, .50), d(.018, .455), d(.026, .405)], 7), .0052), bead(d(.026, .398), .0085, 7, 5)))
    # รองเท้าแตะรัดส้น
    z = 1 if man else .9; foot = mirror(H.foot(sex, False)); sole = last(sex); skin = grow(mirror(H.foot(sex)), .002); w.add(cut(grow(sole, .015), below(H.FLOOR + .028), above(H.FLOOR - .003), k=.006), SOLE, 900, LOW, HIGH, .0072); line_ = sole_line(grow(sole, .014), H.FLOOR + .016); w.sew(STRAP, pair(strip(line_, gradient(sole, line_), .0050, .0034, .005, True)))
    for zz, h_ in ((.092, .0155), (.046, .0145)): w.sew(STRAP, pair(wrap(skin, over_foot(skin, zz * z, -.25, np.pi + .25, 20, .034), h_, .0072, .008, False))); w.sew(PETAL, pair(wrap(skin, over_foot(skin, zz * z, .3, np.pi - .3, 12, .034), .0024, .0092, .004, False)))
    heel = circle(skin, (.167, H.FLOOR + .062, .02), -Z, X, 17, start=-1.75, stop=1.75); w.sew(STRAP, pair(wrap(skin, heel, .0110, .0062, .008, False))); q = over_foot(skin, .070 * z, np.pi / 2, 1.6, 2)[0]; n = gradient(skin, q[None])[0]; w.sew(PINK if not man else GOLDEN, pair(bloom(lambda uv: (q + n * .011 + uv[:, :1] * X + uv[:, 1:] * unit(np.cross(n, X)[None])[0], np.repeat(n[None], len(uv), 0)), np.zeros(2), .021, 5, .3, .0055))); w.sew(PETAL, pair(bead(q + n * .017, .0065, 6, 4)))
    if not man: arm = mirror(H.arm(sex)); r0 = round_arm(arm, ARM_LEN - .045, 13); w.sew(JASMINE, pair(beads(r0 + gradient(arm, r0) * .004, .0088, 6, 4))); w.sew(PINK, pair(pom(r0[4] + gradient(arm, r0[4:5])[0] * .008, .0145, 8, 5)))
    return w

# ---------- ชุดนอน ----------
def pajama(sex):
    man = sex == 'm'; s = 1 if man else .88; BLUE, CREAM, PINK, BUNNY, EYE, STAR, NAVY, EAR, WHITE = range(9)
    w = Tailor('pajama', sex, tone('#6f8fd8' if man else '#7f9be6', 'knit'), tone('#f8f3e6', 'knit'), tone('#f59ab4', 'satin'), tone('#c9cfdd' if man else '#fbd0dc', 'fleece'), tone('#3b3040', 'plastic'), tone('#ffe07a', 'cloth'), tone('#4b67b4', 'cloth'), tone('#f28fa9', 'cloth'), tone('#fffdf8', 'fleece'))
    hem = .485 if man else .500; gap = lambda y: .003 + .080 * s * np.clip((y - 1.03) / .10, 0, 1); top = blouse(sex, .032, None, hem, (.118, .095, .15), .018 if man else .022, open_w=gap, fold=.005); w.add(top, BLUE, 4000); c = top.outer; at = face(c)
    leaf = [(.070, 1.010, .15), (.128, 1.066, .12), (.172, 1.130, .02), (.126, 1.140, -.12), (0, 1.128, -.150)] if man else [(.060, 1.030, .16), (.128, 1.036, .13), (.186, 1.118, .02), (.140, 1.128, -.12), (0, 1.108, -.165)]
    w.sew(CREAM, fold_collar(top, sex, .108, 1.168, .30, leaf, .032, .0085, lift=True)); w.sew(PINK, pair(piping(c, leaf, s, .0048)))
    # สาบกุ๊นชมพู กระดุม กระเป๋าพระจันทร์
    w.sew(CREAM, wrap(c, drape(c, [(0, y) for y in np.linspace(hem + .004, 1.045, 15)]), .0180, .0045, .010, False)); w.sew(PINK, pair(stitch(c, [(.0185, hem + .004), (.0185, .76), (.0185, 1.035)], r=.0056, half=.0026))); ys = np.linspace(.985, hem + .095, 4); w.sew(PINK, dots(c, [(0, y) for y in ys], .0140, off=.004)); w.sew(EYE, eyelets(c, [(0, y) for y in ys], .0165))
    px = .112 * s; w.sew(BLUE, panel_box(at, px - .046, px + .046, .820, .905, .0085, .012)); w.sew(CREAM, wrap(c, drape(c, [(x, .900) for x in np.linspace(px - .046, px + .046, 6)]), .0095, .0115, .005, False)); w.sew(PINK, wrap(c, drape(c, [(x, .889) for x in np.linspace(px - .045, px + .045, 6)]), .0022, .0125, .004, False)); up_at = lambda f, h: (lambda uv: (f(uv)[0] + f(uv)[1] * h, f(uv)[1])); w.sew(STAR, crescent(up_at(at, .0075), np.array([px - .004, .850]), .025, .0045), bloom(up_at(at, .0075), np.array([px + .020, .862]), .0105, 5, .3, .0045, .55, 2))
    # ดาวปะจริงทั่วตัว เว้นที่ของสาบ กระเป๋า และขอบ
    q_ = lambda p: np.abs(p) * [1, 0, 0] + p * [0, 1, 1]; along = lambda p: (q_(p) - SHOULDER) @ D; body = lambda p: np.abs(p[:, 0]) < .20
    ok = lambda p: (p[:, 1] > hem + .055) & (p[:, 1] < 1.13) & ~((p[:, 2] > 0) & (np.abs(p[:, 0]) < .055)) & ~((p[:, 2] > 0) & (np.abs(p[:, 0] - px) < .078) & (np.abs(p[:, 1] - .865) < .085)) & (body(p) | (along(p) < ARM_LEN - .085)) & ~((p[:, 1] > 1.0) & (np.abs(p[:, 0]) < .19)) & ~((p[:, 2] < 0) & (np.abs(p[:, 0]) < .12) & (np.abs(p[:, 1] - .93) < .10))
    rnd = np.random.RandomState(3); spots = scatter(c, ok, .094, (-.60, hem, -.28), (.60, 1.15, .28), 8, 20000); w.sew(STAR, *[bloom(tangent_at(c, p), np.zeros(2), (.0225, .0165, .0195)[i % 3], 5, rnd.uniform(0, 6.28), .0044, .52, 2) for i, p in enumerate(spots)])
    bk = face(c, -1); w.sew(STAR, crescent(bk, np.array([.006, .925]), .056, .0055), *[bloom(bk, np.array(q), r, 5, .3, .0050, .52, 2) for q, r in (((.050, .955), .021), ((.040, .895), .014))]); w.sew(NAVY, stitch(c, [(-.20 * s, 1.040), (0, 1.050), (.20 * s, 1.040)], -1, n=14))
    # ปลายแขน ชายเสื้อ
    end = ARM_LEN - .015; w.sew(CREAM, pair(wrap(c, round_arm(c, end - .024, 28), .0270, .0062, .040))); w.sew(PINK, pair(wrap(c, round_arm(c, end - .054, 28), .0034, .0074, .006)))
    if man: w.sew(CREAM, wrap(c, round_body(c, hem + .012, 54), .0150, .0050, .042)); w.sew(PINK, wrap(c, round_body(c, hem + .029, 52), .0030, .0062, .005))
    else:
        r0 = round_body(c, hem + .012, 100); u = unit(r0 * [1, 0, 1]); w.sew(CREAM, ruffle(r0 + u * .001, u, unit(u * .30 - Y), .044, 25, .0070, .0060, 3)); w.sew(PINK, wrap(c, round_body(c, hem + .014, 52), .0058, .0058, .040)); r1 = round_arm(c, end, 36); w.sew(CREAM, pair(ruffle(r1 - gradient(c, r1) * .012, gradient(c, r1), D, .022, 12, .0040, .0055, 3)))
        k = drape(c, [(0, 1.040)])[0] + [0, 0, .014]; w.sew(PINK, bow(k, .066, .030, Z, Y, .014, .25)); d = lambda x, y: drape(c, [(x, y)])[0] + [0, 0, .013]; w.sew(PINK, pair(tail([k, d(.016, 1.01), d(.030, .965)], .008, .013)))
    # กางเกง: ดาว ปลายขากุ๊น เชือกรูด กระเป๋าหลัง
    low = -.115; leg = slacks(sex, .029, .600, low, .010, 0, .0045); w.add(leg, BLUE, 3000); l = leg.outer; spots = scatter(l, lambda p: (p[:, 1] < hem - .035) & (p[:, 1] > low + .065) & (np.abs(p[:, 0]) > .05), .092, (-.34, low, -.22), (.34, hem, .22), 5, 14000); w.sew(STAR, *[bloom(tangent_at(l, p), np.zeros(2), (.0215, .0160, .0190)[i % 3], 5, rnd.uniform(0, 6.28), .0044, .52, 2) for i, p in enumerate(spots)])
    w.sew(CREAM, pair(wrap(l, round_leg(l, sex, low + .018, 30), .0210, .0060, .038))); w.sew(PINK, pair(wrap(l, round_leg(l, sex, low + .042, 30), .0032, .0070, .006))); d = lambda x, y: drape(l, [(x, y)])[0] + [0, 0, .007]
    if man: w.sew(CREAM, pair(cord(smooth_line([d(.010, .51), d(.020, .455), d(.030, .398)], 7), .0056), bead(d(.030, .392), .0098, 7, 5)))
    slippers(w, sex, BUNNY, WHITE, EAR, EYE, PINK, CREAM); return w
def slippers(w, sex, fluff, white, ear, eye, ribbon, sole):
    """รองเท้ากระต่าย: หน้าอยู่หัวรองเท้า หูลู่หลัง หางปุยที่ส้น"""
    s = 1 if sex == 'm' else .9; foot = last(sex); r = .028; top = H.ANKLE[1] - .030; body = cloth(union(foot, mirror(cut(H.leg(sex), below(H.ANKLE[1] + .02))), k=.03), r, below(top, .06)); w.add(body, fluff, 2200, (-.42, H.FLOOR - .05, -.24), (.42, H.ANKLE[1] + .06, .42), .0085); f = body.outer
    w.add(cut(grow(foot, r + .006), below(H.FLOOR + .020), above(H.FLOOR - .004), k=.006), sole, 600, LOW, HIGH, .0080); x0 = .168; w.sew(white, pair(fur(f, circle(f, (.166, top - .010, -.020), unit(np.array([[0, -.06, 1.]]))[0], X, 26), .018, .014, seed=21)))
    n_at = lambda p: gradient(f, np.asarray(p, float)[None])[0]; z = .128 * s
    stay = lambda p: H.weights(np.c_[p[:, 0], np.minimum(p[:, 1], H.FLOOR + .06), p[:, 2]], sex)  # หูสูงกว่าข้อเท้า ถ้าคิดน้ำหนักตามความสูงจะไปติดหน้าแข้งแล้วหูล้ม
    for q in (-1, 1):
        a = ray(f, np.array([[x0 + q * .026 * s, top - .014, .02]]), Z)[0] - [0, 0, .006]  # โคนหูอยู่ขอบหน้า ไม่ใช่ในช่องใส่เท้า
        if sex == 'm': path = a + np.array([(0, 0, 0), (q * .012, .040, .002), (q * .038, .056, .006), (q * .066, .038, .010), (q * .076, -.004, .012)]); up = unit(np.array([[q * .1, .1, 1], [q * .2, .6, .7], [q * .5, .6, .6]]))
        else: path = a + np.array([(0, 0, 0), (q * .006, .038, .002), (q * .014, .074, .005), (q * .024, .106, .010), (q * .036, .128, .018)]); up = unit(np.array([[0, .1, 1], [0, .0, 1], [0, -.15, 1]]))
        path = smooth_line(path, 10); u = np.stack([np.interp(np.linspace(0, 2, 10), range(3), up[:, i]) for i in range(3)], 1); h = np.array([.013, .018, .022, .025, .026, .026, .024, .020, .014, .007]) * s
        w.sew(fluff, pair(strip(path, u, h, .0085, .0070)), weigh=stay); w.sew(ear, pair(strip(path[1:9] + u[1:9] * .0062, u[1:9], h[1:9] * .55, .0045, .004)), weigh=stay)
        e = ray(f, np.array([[x0 + q * .031 * s, H.FLOOR + .078, .02]]), Z)[0]
        if sex == 'm': c = np.array([ray(f, np.array([[x0 + q * .031 * s + d, H.FLOOR + .078 - .007 * np.cos(d * 130), .02]]), Z)[0] for d in np.linspace(-.012, .012, 6)]); w.sew(eye, pair(cord(c + [0, .001, .002], .0032)))  # ตาหลับ
        else: w.sew(eye, pair(bead(e, (.0095, .0115, .0070), 9, 6))); w.sew(white, pair(bead(e + [q * .000 + .003, .004, .0065], .0032, 6, 4)))
        m = ray(f, np.array([[x0 + q * .011 * s, H.FLOOR + .050, .02]]), Z)[0]; w.sew(white, pair(bead(m, (.0150, .0120, .0100), 9, 6))); k = ray(f, np.array([[x0 + q * .044 * s, H.FLOOR + .054, .02]]), Z)[0]; w.sew(ear, pair(bead(k, (.0100, .0070, .0050), 8, 5)))
    m = ray(f, np.array([[x0, H.FLOOR + .061, .02]]), Z)[0]; w.sew(ear, pair(bead(m + [0, 0, .006], (.0080, .0062, .0060), 8, 5))); t = ray(f, np.array([[.167, H.FLOOR + .052, .0]]), -Z)[0]; w.sew(white, pair(pom(t - [0, 0, .012], .0240, 9, 6)))
    if sex == 'f': a = ray(f, np.array([[x0, top - .014, .02]]), Z)[0]; w.sew(ribbon, pair(bow(a + [0, .010, .014], .026, .011, unit(np.array([[0, .4, 1.]]))[0], Y, .006, small=True)), weigh=stay)
