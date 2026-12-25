"""รองเท้าผ้าใบ รองเท้าวิ่ง สตั๊ด หุ้มข้อ และบูตทำงาน: พื้น ลิ้น ตาไก่ เชือกผูกโบว์ ลายข้าง หูส้น ดอกยาง"""
import numpy as np
from street_kit import *

F0 = H.FLOOR
def shoes(w, sex, up, sole, lace, trim, line, tongue=None, tongue_up=.024, toe=None, top=None, rows=3, r=.016, sole_h=.036, logo='bars', studs=False, lugs=False, bow=True, strap=None, sock=None, sock_top=None, heel=.010, tab=True):
    """สีทุกตัวเป็นเลขช่อง · top = ความสูงปากรองเท้า · strap = สีสายรัดข้อ · sock = สีถุงเท้าที่โผล่จากปากรองเท้า"""
    s = 1 if sex == 'm' else .9; foot = last(sex); top = H.ANKLE[1] - .008 if top is None else top; x0 = .169; base = F0 + (.013 if studs else .003)
    shaft = union(foot, mirror(cut(H.leg(sex), below(top + .075))), k=.03); fat = lambda p: r + .005 * ease(F0 + .10, F0 + .03, p[:, 1]); skin = grow(shaft, fat)
    body = cut(shell(shaft, -.010, fat), below(top), above(F0 + (.026 if studs else .010)), k=.010); body.outer = skin
    body.solid = cut(skin, below(top - .030))  # ฝ่าเท้าต้องถูกซ่อนด้วย ไม่งั้นโผล่ใต้พื้น
    lo, hi = (-.36, F0 - .03, -.24), (.36, top + .04, .38)
    w.add(body, up, 1900, lo, hi, .0074)
    rim_y = lambda p: F0 + sole_h + heel * ease(.04, -.07, p[:, 2]) + .006 * ease(.12, .19, p[:, 2]); wall = grow(foot, r + .016)
    under = cut(wall, lambda p: p[:, 1] - rim_y(p), above(base), k=.009); w.add(under, sole, 1150, lo, (.36, F0 + .09, .38), .0060)
    side = lambda y, a: ray(wall, np.stack([0 * a + x0, 0 * a + y, 0 * a + .045], 1), turn(np.radians(a)), .3, 80)
    bits = {k: [] for k in (up, sole, lace, trim, line)}; put = lambda slot, *q: bits.setdefault(slot, []).extend(q)
    put(trim, tape(wall, side(F0 + .020 + (.006 if studs else 0), RING[::2]), .0042, .0035, closed=True, step=.022))
    if toe is not None:
        cap = cut(shell(shaft, 0, lambda p: fat(p) + .0055), half((0, .60, -1), (0, F0 + .055, .128 * s)), above(F0 + .020), k=.007); w.add(cap, toe, 700, (-.27, F0, .06), (.27, F0 + .13, .30), .0056)
        z = np.linspace(-.052, .052, 13) * s
        put(lace, stitch(skin, ray(skin, np.stack([x0 + z, 0 * z + F0 + .22, .098 * s - 9 * z ** 2], 1), np.broadcast_to([0, -1., 0], (13, 3)), .3, 90), dash=.009, gap=.007, w=.0022))
    # แนวหลังเท้าจากหัวรองเท้าขึ้นหน้าแข้ง ใช้วางลิ้น ตาไก่ และเชือก
    ys = np.linspace(F0 + .072, top + tongue_up, 90); mid = resample(face(skin, 0 * ys + x0, ys), .004); mid = mid[mid[:, 2] < .122 * s]; low = mid[mid[:, 1] < top - .004]
    tongue = trim if tongue is None else tongue; put(tongue, tape(skin, mid, .024 * s, .0065, WRAP, step=.018, sink=.010))
    stay = lambda k: snap(skin, low + [k * .035 * s, 0, 0]); put(trim if tongue != trim else up, *[tape(skin, stay(k), .0095, .0068, step=.020) for k in (-1, 1)])
    at = np.linspace(2, len(low) - 3, rows + 1).astype(int); eye = lambda i, k: snap(skin, low[at[i]] + [k * .031 * s, 0, 0])
    put(line, *[patch(skin, eye(i, k), oval(.0055, m=6), .0095, [(1, None), (.95, 1), (0, .7)]) for i in range(rows + 1) for k in (-1, 1)])
    across = lambda a, b: cord(np.linspace(a, b, 7), .0052, f=skin, lift=.0115, sides=4, step=.016)
    put(lace, across(eye(0, -1), eye(0, 1)), *[across(eye(i, k), eye(i + 1, -k)) for i in range(rows) for k in (-1, 1)])
    if bow:
        c = low[at[-1]]; n = slope(skin, c[None])[1][0]; x, y = np.array([1., 0, 0]), np.cross(n, [1., 0, 0]); c = c + n * .0145; y = y * np.sign(y[1] + 1e-9)
        for k in (-1, 1):
            put(lace, cord(curve([c, c + x * k * .020 + y * .013 + n * .009, c + x * k * .040 * s + n * .005, c + x * k * .024 - y * .012 + n * .003, c], 5), .0046, sides=4, step=.013))
            put(lace, cord(curve([c, c + x * k * .012 - y * .014 + n * .004, c + x * k * .020 - y * .030 - n * .002], 5), .0042, sides=4, step=.013))
        put(lace, cord([c - x * .005, c + x * .005], .0072, sides=6))
    put(line, cord(on_leg(skin, sex, top - .001, RING[::3]), .0105, True, skin, -.003, 5, step=.024))
    if tab:
        h = ray(skin, [(.166, top - .036, -.02)], [(0, 0, -1)], .2); put(trim, patch(skin, h, rrect(.016 * s, .030, .007, 20), .0065)); p = h[0]
        put(line, cord(curve([p + [0, .018, -.006], p + [0, .040, -.012], p + [0, .046, -.002], p + [0, .034, .004]], 4), .0050, sides=6))
    flank = lambda z, y, k: ray(skin, np.stack([0 * z + x0, y + 0 * z, z], 1), np.broadcast_to([k, 0, 0.], (len(z), 3)), .2, 60)
    for k in (-1, 1):
        if logo == 'bars': put(trim, *[tape(skin, flank(np.linspace(z0, z0 - .030, 6) * s, F0 + np.linspace(.050, .108, 6), k), .0095, .0055, step=.016) for z0 in (.052, .018)])
        if logo == 'wave': put(trim, tape(skin, flank(np.linspace(.085, -.055, 12) * s, F0 + .060 + .052 * np.linspace(0, 1, 12) ** 2.2, k), np.linspace(.012, .0035, 6), .0055, step=.016))
        if logo == 'ball' and k > 0:
            c = ray(skin, [(x0, top - .040, -.006)], [(k, 0, 0)], .2); put(line, patch(skin, c, oval(.021, m=18), .006)); put(trim, patch(skin, c, star(.0145), .0088))
        if logo == 'panel': put(line, stitch(skin, flank(np.linspace(.070, -.050, 10) * s, F0 + .060 + .036 * np.linspace(0, 1, 10) ** 1.6, k), w=.0024), stitch(skin, flank(np.linspace(.070, -.050, 10) * s, F0 + .069 + .040 * np.linspace(0, 1, 10) ** 1.6, k), w=.0024))
    if strap is not None:
        y = top - .024; put(strap, tape(skin, on_leg(skin, sex, y, RING[::3]), .0130, .0095, closed=True, step=.034)); c = on_leg(skin, sex, y, 62.); put(line, patch(skin, c, rrect(.012, .012, .004, 16), .0130))
    drop = lambda x, z: np.stack([x, 0 * x + F0 + .05, 0 * x + z], 1)
    if studs: put(trim, *[cord([(x0 + x * s, F0 + .020, z * s), (x0 + x * s, F0 + .0085, z * s)], [.0125, .0095], sides=6, step=.02) for x, z in ((-.040, .125), (.040, .118), (-.046, .070), (.046, .064), (-.030, -.050), (.032, -.050), (0, .165))])
    else: put(trim, *[tape(under, ray(under, drop(np.linspace(-.044, .044, 7) * s + x0, z * s), np.broadcast_to([0, -1., 0], (7, 3)), .08, 40), .0065, .003, WELT, step=.045) for z in (-.055, -.025, .020, .055, .090, .125, .160)])
    if lugs: put(trim, *[patch(wall, side(F0 + .014, np.array([a]))[0], rrect(.0170, .0095, .003, 8), .0055, [(1, None), (.9, 1), (0, 1)]) for a in range(0, 360, 30)])
    for slot, q in bits.items():
        if q: w.add(both(*q), slot)
    if sock is not None:
        g = cloth(mirror(H.leg(sex)), .008, below(top + .055 if sock_top is None else sock_top), above(H.ANKLE[1] - .040), deep=-.006); w.add(g, sock, 640, (-.32, top - .10, -.2), (.32, (sock_top or top) + .10, .2), .0078); return skin, g
    return skin, None
