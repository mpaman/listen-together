"""ทรงยาวและผมมัดสี่แบบ กับผมเคราหมวกของซานต้า"""
from hair_kit import *
from sdf import _len, ball, cut, grow, half, tube as rod, union

def _fall(p):
    """ปลายผมยาวไปกับอก โคนไปกับหัว ก้มเงยแล้วผมไม่ทิ่มหลัง"""
    w = np.zeros((len(p), len(H.BONES))); t = ease(1.36, 1.08, p[:, 1]); w[:, H.IDX['head']] = 1 - t; w[:, H.IDX['chest']] = t; return w

def bow(h, at, size, tilt=0, tails=.12, weigh=None, slot=ACC, knot=ACC2, up=(0, 0, -1.)):
    """โบ: ห่วงผ้าสองข้างมีรอยจับจีบ ปมกลาง และชายสองเส้น"""
    c, s = np.cos(np.radians(tilt)), np.sin(np.radians(tilt)); X = np.array([c, s, 0]); Y = np.array([-s, c, 0]); up = np.array(up)
    for k in (-1, 1):
        h.lock([at + X * k * size * .10, at + X * k * size * .62 + Y * size * .20 + up * size * .10, at + X * k * size * 1.05 + Y * size * .10], size * .46, size * .30, n=7, slot=slot, dark=0, up=up, root=.25, peak=.75, sharp=2.2, tip=.55, bend=0, weigh=weigh)
        h.lock([at + X * k * size * .10, at + X * k * size * .30 - Y * tails * .55 + up * .012, at + X * k * size * .46 - Y * tails], size * .17, size * .07, n=5, prof=SMOOTH, slot=slot, dark=0, up=up, root=.6, peak=.9, tip=.85, bend=0, weigh=weigh)
    h.blob(at + up * size * .10, (size * .20, size * .24, size * .17), knot, 8, 6, weigh=weigh)

def bangs(h, spec, w=.040, lift=.052, **k):
    """หน้าม้า: (มุมโคน มุมปลาย ปลายสูงเท่าไร) เรียวปลายสะอาด สลับสั้นยาว"""
    for i, (a, b, el, *q) in enumerate(spec):
        z = q[0] if q else w; h.lock([(a * 1.2, 82, .036), (a * 1.05, 58, lift), (a, 44, lift + .010), (a * .5 + b * .5, 29, lift + .012), (b, el, lift * .66)], z, n=11, glow=(.45, .58), **k)

def bob(h):
    h.scalp({0: 30, 45: 24, 62: 6, 80: -12, 120: -26, 180: -34}, .034)
    # ชั้นในยาวกว่าและงุ้มเข้าคอ ชั้นนอกพองกลางแล้วเฉียงยาวมาด้านหน้า
    for az in (70, 88, 106, 124, 142, 160, 178): h.pair([(az, 40, .03), (az, 6, .058), hang(az, -.16, .372), hang(az - 3, -.262 - .035 * np.cos(np.radians(az)), .322)], .066, n=9, sharp=2.6, slot=MID, floor=.03)
    for i, az in enumerate((59, 73, 89, 105, 121, 137, 153, 170)):
        end = -.245 - .070 * np.cos(np.radians(az)) - .012 * (i % 2)
        h.pair([(az * .55 + 70, 80, .040), (az, 48, .076), (az, 10, .088), hang(az, -.12, .418), hang(az - 5, end, .372 - .012 * (i % 2))], .064 if i else .046, n=12, prof=FINE, sharp=2.4, peak=.55, glow=(.30, .42), floor=.04)
        if i % 2: h.strands([[(s * (az * .55 + 74), 78, .046), (s * (az + 6), 46, .082), (s * (az + 5), 8, .094), hang(s * (az + 4), -.12, .426), hang(s * (az + 1), end + .02, .388)] for s in (-1, 1)], n=9)
    bangs(h, [(-50, -53, 9), (-34, -36, 11), (-18, -19, 13), (-2, -2, 13.5), (14, 15, 13), (30, 32, 11), (46, 50, 9)], w=.052, sharp=2.6, peak=.6)
    bangs(h, [(-42, -44, 8, .024), (-26, -29, 11, .026), (-10, -8, 11, .026), (6, 8, 12, .024), (22, 25, 10, .026), (38, 41, 9, .024)], lift=.062, sharp=2.0)
    for d, slot in ((0, ACC), (9, ACC2)):  # กิ๊บสองตัวเหนือขมับ
        a, b = skin(52 + d * .4, 36 - d, .110)[0], skin(68 + d * .3, 29 - d, .117)[0]; h.tube([a, a * .67 + b * .33, a * .33 + b * .67, b], .015, slot, sides=6, up=aim(60, 30))
bob.tones = ([['#ffd166', 'plastic'], ['#ff7d8f', 'plastic']],)

def long(h):
    h.scalp({0: 32, 45: 26, 62: 8, 80: -10, 120: -24, 180: -34}, .032)
    def low(az, y, k=1.0, out=0): a = np.radians(az); return np.array([np.sin(a) * .285 * k, y, np.cos(a) * .10 - .180 - out])
    for i, az in enumerate((84, 103, 122, 141, 160, 179)): h.pair([(az, 36, .03), (az, 0, .060), (az, -26, .060), low(az, 1.14), low(az, .93, .95), low(az, .74 + .035 * (i % 2), .84)], .066, n=13, slot=MID, sharp=2.2, peak=.55, weigh=_fall, floor=.03)
    for i, az in enumerate((76, 93, 111, 129, 147, 166)):
        path = [(az * .5 + 80, 80, .040), (az, 46, .072), (az, 6, .084), (az, -24, .080), low(az, 1.13, 1.04, .020), low(az, .97, 1.0, .026), low(az, .80 + .05 * (i % 3), .88, .020)]
        h.pair(path, .058, n=15, prof=FINE, sharp=2.0, peak=.5, glow=(.22, .32), weigh=_fall, floor=.035)
        if i % 2 == 0: h.strands([[(s * (p[0] + 8), p[1], p[2] + .008) if isinstance(p, tuple) else p * [s, 1, 1] + [.018 * s, .03, -.012] for p in path] for s in (-1, 1)], n=12, weigh=_fall)
    # ปอยกรอบหน้ายาวถึงคาง และหน้าม้าซีทรูแสกเล็กน้อย
    h.pair([(40, 52, .04), (60, 28, .072), (69, -4, .060), hang(69, -.20, .372), hang(67, -.36, .330)], .046, n=12, glow=(.25, .36), sharp=2.0, floor=.03); h.pair([(50, 48, .04), (70, 24, .080), (78, -6, .072), hang(78, -.18, .400), hang(76, -.30, .372)], .040, n=11, floor=.03)
    bangs(h, [(-40, -50, 6, .030), (-27, -36, 9, .034), (-13, -20, 11, .034), (0, -6, 13, .028), (12, 9, 11, .034), (26, 27, 9, .034), (40, 46, 6, .030)], sharp=1.8)
    bangs(h, [(-33, -43, 8, .013), (-6, -13, 9, .013), (6, 2, 10, .013), (19, 18, 8, .013), (33, 37, 8, .013)], lift=.058, prof=RIDGE)
    # ผมครึ่งหัวรวบไปหลัง ผูกโบ
    h.pair([(56, 50, .066), (96, 47, .098), (140, 40, .106), (176, 28, .110)], .040, n=11, prof=FINE, tip=.5); h.pair([(60, 39, .068), (102, 37, .100), (144, 32, .106), (177, 23, .110)], .032, n=11, tip=.5)
    bow(h, skin(180, 25, .130)[0], .125, tails=.20)
long.tones = ([['#ff8fab', 'satin'], ['#e5688a', 'satin']],)

TIE = SKULL + np.array([0, .235, -.350])
def _swing(p):
    """หางม้าแกว่งด้วยกระดูก tail โคนที่ยางรัดอยู่กับหัว"""
    d = _len(p - TIE); w = np.zeros((len(p), len(H.BONES))); a = ease(.04, .13, d); b = ease(1.70, 1.50, p[:, 1]) * a
    w[:, H.IDX['head']] = 1 - a; w[:, H.IDX['tail1']] = a - b; w[:, H.IDX['tail2']] = b; return w

def gathered(h, at, bearings, line, w, up=.034, end=9, half_only=False, slot=None, fine=True, **k):
    """ผมเรียบตึงจากไรผมไปรวมที่จุดมัด · line = ไรผม ใช้หาว่าช่อเริ่มตรงไหน"""
    keys = sorted(line)
    for i, b in enumerate(bearings):
        for d in np.arange(20, 150, 1.5):
            az, el = from_whorl(at, b, d); f = abs((az + 180) % 360 - 180)
            if el < np.interp(f, keys, [line[x] for x in keys]) or (half_only and np.sin(np.radians(az)) * np.cos(np.radians(el)) < .025): break
        pts = [(*from_whorl(at, b, d * q), up * l) for q, l in ((1.03, -.10), (.72, .85), (.40, 1.05))] + [(*from_whorl(at, b, end), up * 1.35)]
        h.lock(pts, w, n=8, tip=.55, peak=.42, root=.08, dark=1, slot=slot, **k)
        if fine and i % 2: h.strands([[(*from_whorl(at, b + 5, d * q), up * l) for q, l in ((.94, .4), (.66, .9), (.34, 1.1))] + [(*from_whorl(at, b + 3, end), up * 1.4)]], tip=.4)

def pony(h):
    line = {0: 35, 30: 34, 46: 26, 60: 12, 70: 0, 80: 2, 92: 8, 104: 2, 114: -14, 128: -27, 150: -34, 180: -37}; h.scalp(line, .020)
    gathered(h, (180, 38), np.linspace(-176, 176, 27), line, .058)
    for r, az, L, w in [(.052, a, l, .070) for a, l in ((0, .52), (52, .47), (104, .43), (156, .46), (204, .46), (256, .43), (308, .47))] + [(.080, a, l, .046) for a, l in ((26, .42), (80, .36), (180, .38), (280, .36), (334, .42))]:
        a = np.radians(az); o = np.array([np.sin(a), 0, -np.cos(a)]); c = [TIE + [0, -.010, .02], TIE + [0, .045, -.10], TIE + [0, -.03, -.205], TIE + [0, -.20, -.245], TIE + [0, -L + .08, -.205], TIE + [0, -L, -.215]]
        g = (.25, .75, 1.25, 1.15, .75, .30); h.lock([p + o * [1.35, 1, 1] * r * k + [0, np.cos(a) * r * .5 * (i in (1, 2)), 0] for i, (p, k) in enumerate(zip(c, g))], w, n=13, prof=FINE if w > .05 else SLIM, up=o + [0, .15, 0], glow=(.28, .42), sharp=1.8, peak=.5, root=.5, bend=0, weigh=_swing)
    q = np.linspace(0, 2 * np.pi, 22, endpoint=False); ax = np.array([0, .42, -.907]); u = np.array([1., 0, 0]); v = np.cross(ax, u); at = TIE + [0, .012, -.030]  # ยางมัดผมผ้าย่น
    for k, (R, r) in enumerate(((.064, .030), (.074, .020))): h.tube(at + ax * (.014 * k) + np.outer(np.cos(q), u) * (R + .007 * np.cos(q * 11))[:, None] + np.outer(np.sin(q), v) * (R + .007 * np.cos(q * 11))[:, None], r, [ACC, ACC2][k], sides=7, closed=True)
    bangs(h, [(30, 50, 9, .038), (17, 34, 12, .042), (4, 18, 15, .042), (-9, 1, 17, .036), (-20, -34, 13, .040), (-32, -50, 9, .036)], sharp=1.8); bangs(h, [(24, 42, 11, .014), (-3, 9, 13, .014), (-26, -42, 11, .014)], lift=.058, prof=RIDGE)
    h.pair([(56, 32, .03), (67, 8, .044), hang(72, -.10, .366), hang(74, -.24, .366), hang(70, -.31, .345)], .026, n=11, sharp=1.6)
    h.pair([(150, -28, .02), (152, -42, .030), (156, -56, .036)], .016, n=6, prof=RIDGE)
pony.tones = ([['#e25b6b', 'velvet'], ['#f48a97', 'velvet']],)

def buns(h):
    line = {0: 32, 30: 31, 46: 25, 60: 10, 70: -4, 80: 0, 92: 8, 104: 2, 114: -14, 128: -27, 150: -34, 180: -37}; h.scalp(line, .020)
    at = (112, 52); B = skin(*at, .058)[0]; N = aim(*at)
    count = h.count; gathered(h, at, np.linspace(-180, 180, 24, endpoint=False), line, .050, half_only=True, end=14)
    X = np.cross(N, [0, 0, 1.]); X /= np.linalg.norm(X); Y = np.cross(N, X)
    # มวยขดเป็นเกลียวจากฐานขึ้นยอด เห็นปลายผมสอดเก็บ
    q = np.linspace(0, 1, 34); a = q * 3.1 * 2 * np.pi; r = .094 * np.sqrt(np.clip(1 - (q * .97) ** 2.2, 0, 1)); core = B + np.outer(np.cos(a) * r, X) + np.outer(np.sin(a) * r, Y) + np.outer(.012 + .128 * q, N)
    h.tube(core, [.030, .042, .044, .042, .038, .026], HAIR, sides=7, up=N); h.blob(B + N * .06, (.085, .085, .085), SHADE, 8, 6)
    for f in (.35, 1.6, 3.2, 4.7): h.lock([B + (X * np.cos(f + t) + Y * np.sin(f + t)) * R + N * z for t, R, z in ((0, .120, .030), (.7, .128, .062), (1.4, .100, .108), (2.1, .050, .150))], .016, .012, n=7, prof=RIDGE, up=N, slot=MID, bend=0)
    t = np.linspace(0, 2 * np.pi, 16, endpoint=False); h.tube(B + np.outer(np.cos(t), X) * .112 + np.outer(np.sin(t), Y) * .112 + N * .002, .017, ACC, sides=6, closed=True, up=N)
    half_v, half_t, half_n, half_c, half_w = (np.concatenate(x) for x in (h.v[1:], h.t[1:], h.n[1:], h.c[1:], h.w[1:]))
    flip = np.array([-1, 1, 1]); h.put(half_v * flip, half_t[:, ::-1] - count, half_c, weigh=lambda p: half_w, n=half_n * flip)  # อีกข้างเป็นเงากระจก
    for s in (-1, 1): bow(h, B * [s, 1, 1] + N * [s, 1, 1] * .010 + [.030 * s, -.030, .118], .058, tilt=-14 * s, tails=.085, up=(0, .1, 1.))
    bangs(h, [(-42, -52, 8, .034), (-28, -37, 11, .040), (-14, -21, 14, .040), (0, -5, 16, .034), (12, 9, 14, .040), (27, 27, 11, .040), (41, 47, 8, .034)], sharp=1.9); bangs(h, [(-35, -45, 9, .013), (-6, -13, 12, .013), (6, 2, 13, .013), (34, 38, 9, .013)], lift=.058, prof=RIDGE)
    h.pair([(56, 34, .03), (66, 8, .050), hang(70, -.12, .376), hang(70, -.28, .372), hang(65, -.39, .335)], .036, n=12, sharp=1.6)
    h.pair([(62, 30, .03), (74, 4, .044), hang(78, -.10, .384), hang(80, -.22, .378)], .018, n=9, prof=RIDGE); h.pair([(150, -28, .02), (152, -42, .030), (154, -56, .036)], .016, n=6, prof=RIDGE)
buns.tones = ([['#7fd1c7', 'satin'], ['#4fb0a8', 'satin']],)

HAT, FUR = ACC, ACC2
def santa(h):
    """ผม เครา หนวด และหมวกของซานต้าในฉาก ผู้เล่นเลือกไม่ได้"""
    rng = np.random.default_rng(4); lo, hi = (-.62, .55, -.62), (.62, 2.30, .55)
    h.scalp({0: 34, 50: 24, 66: 0, 80: -8, 110: -24, 180: -36}, .030, slot=MID)
    for r, (el, end, up) in enumerate(((16, -30, .040), (6, -14, .056))):
        for az in np.linspace(82 + 8 * r, 180, 8 - r): h.pair([(az, el, .02), (az + 3, (el + end) / 2, up), (az - 3, end, up * .8), (az + 5, end - 11, up * 1.2)], .050, n=8, slot=HAIR if r else MID)
    # เคราสามชั้น ปลายงอนสลับข้าง ยาวสุดกลางคาง
    for k, (el, L, up, n) in enumerate(((-2, .30, .034, 13), (3, .22, .050, 12), (7, .13, .062, 10))):
        for i, az in enumerate(np.linspace(-80, 80, n)):  # แนวเคราไต่จากคางขึ้นจอน หลบแก้มและตา
            a = abs(az) / 80; c = np.array([np.sin(np.radians(az)), 0, np.cos(np.radians(az))]); s = skin(az, np.interp(abs(az), [0, 38, 58, 70, 80], [-37, -35, -25, -8, 6]) + el, .008)[0]
            drop = L * (1 - .45 * a) * rng.uniform(.9, 1.08); h.lock([s, s + c * up + [0, -drop * .38, 0], s + c * up * (.95 - .35 * (1 - a)) + [0, -drop * .75, 0], s + c * up * .9 + [.030 * (-1) ** i, -drop, .012]], .050, n=8, prof=STRAND, up=c, bend=1.2, slot=[MID, HAIR, HAIR][k], dark=1, sharp=2.0)
    h.pair([(1, -23, .020), (13, -28, .044), (27, -27, .044), (39, -20, .034), (43, -12, .026)], .030, .028, n=11, prof=FINE, dark=0, root=.7, peak=.4); h.pair([(3, -23, .018), (15, -29, .044), (28, -28, .044), (38, -20, .036)], .024, .024, n=8, dark=0, slot=MID)
    h.pair([(10, 13, .020), (23, 17, .026), (37, 11, .020)], .022, .020, n=7, dark=0)
    tip = [SKULL + p for p in ([0, .26, -.02], [.02, .45, -.05], [.12, .56, -.12], [.27, .50, -.18], [.36, .36, -.20])]
    creases = lambda p: .010 * np.sin((p[:, 1] - SKULL[1]) * 46 + p[:, 0] * 18) * ease(SKULL[1] + .30, SKULL[1] + .42, p[:, 1])
    hat = union(cut(grow(H.head('m'), .056), half((0, -1, -.10), SKULL + [0, .150, 0]), k=.02), rod(tip, [.270, .185, .125, .082, .045]), k=.05); h.solid(lambda p: hat(p) - creases(p), lo, hi, .0095, 2600, HAT, sym=False)
    fur = lambda d: 1 + .10 * np.sin(d[:, 0] * 23 + d[:, 1] * 17) * np.sin(d[:, 2] * 21 - d[:, 1] * 13)
    ring = np.array([skin(a, 27 - 4 * (1 - np.cos(np.radians(a))), .042)[0] for a in np.linspace(0, 360, 40, endpoint=False)]); q = np.arange(40)
    h.tube(ring + [0, .008, 0] * np.sin(q * 2.2)[:, None], .056 + .0, FUR, sides=9, closed=True)
    for i in range(0, 40): h.blob(ring[i] + aim(i * 9, 25 + 30 * np.sin(i * 2.4)) * .030, (.034, .032, .034), FUR, 6, 4)
    h.blob(SKULL + [.375, .315, -.20], (.074, .074, .074), FUR, 14, 10, dent=fur)
santa.tones = ([['#c9282f', 'fleece'], ['#fff7ec', 'fleece']], [['#fbf7ef', 'hair', 0, 'fixed'], ['#cfc8bf', 'hair', 0, 'fixed'], ['#ebe5db', 'hair', 0, 'fixed'], ['#ffffff', 'hair', 0, 'fixed']])

STYLES = dict(bob=bob, long=long, pony=pony, buns=buns, santa=santa)
