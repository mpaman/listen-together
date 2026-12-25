"""ทรงสั้นสี่แบบ: สั้นปัดข้าง ตั้งแหลม หยิก แสกกลาง"""
from hair_kit import *
from hair_kit import _head

EARS = {0: 32, 28: 31, 46: 25, 60: 12, 70: -10, 78: -13, 83: 3, 92: 9, 102: 4, 110: -14, 125: -27, 150: -35, 180: -37}  # ไรผมเปิดหู มีจอนหน้าหู

REACH = {0: 103, 28: 101, 46: 95, 60: 84, 72: 72, 90: 66, 105: 64}  # จากขวัญถึงปลายผม (องศา) ตามทิศ สั้นลงเหนือหู

def layers(h, rows, at=(176, 60), reach=REACH, spread=100, swirl=8, seed=5, fine=0, **k):
    """ผมแผ่จากขวัญลงมาเป็นชั้น ชั้นบนทับชั้นล่าง · rows = (โคน ปลาย เป็นสัดส่วนของ reach, ลอย, กว้าง, จำนวน)"""
    rng = np.random.default_rng(seed); keys = sorted(reach); far = lambda b: np.interp(abs(b), keys, [reach[x] for x in keys])
    for r, (a, c, up, w, n) in enumerate(rows):
        for i, b in enumerate(np.linspace(-spread, spread, n)):
            b += rng.uniform(-3, 3) + (r % 2) * spread / n; R = far(b); z = c * R * rng.uniform(.95, 1.04)
            pts = [(*from_whorl(at, b + swirl * (d / 60) + (rng.uniform(-3, 3) if q == 2 else 0), d), l) for q, (d, l) in enumerate(((a * R, up * .5), ((a * R + z) * .52, up), (z, up * .42)))]
            h.lock(pts, w * rng.uniform(.85, 1.15), **k)
            if fine and rng.random() < fine: h.strands([[(p[0] + rng.uniform(-6, 6) * (q > 0), p[1], p[2]) for q, p in enumerate(pts)]], w=.010 + .006 * rng.random())

def short(h):
    h.scalp(EARS, .020)
    layers(h, [(.56, 1.0, .026, .050, 14), (.28, .84, .040, .055, 13), (.02, .60, .054, .058, 12)], n=8, fine=.5, spread=112)
    # แสกข้าง ปัดข้ามหน้าผากไปอีกฝั่ง ยกพองตรงโคนแล้วทิ้งปลายเหนือขมับ
    for path, w in (([(-128, 62, .03), (176, 82, .086), (122, 58, .080), (114, 18, .034)], .080), ([(-100, 66, .02), (60, 80, .090), (100, 48, .078), (104, 12, .024)], .088), ([(-66, 58, .02), (20, 72, .100), (72, 46, .082), (84, 12, .026)], .092),
                    ([(-48, 47, .02), (-2, 58, .100), (44, 42, .086), (68, 8, .030)], .090), ([(-40, 38, .02), (-8, 42, .080), (28, 33, .078), (54, 12, .030)], .074)):
        h.lock(path, w, n=11, prof=FINE, glow=(.3, .45))
    for path, w in (([(-24, 38, .03), (-14, 31, .066), (0, 15, .040)], .040), ([(-2, 40, .05), (10, 30, .080), (25, 14, .044)], .046), ([(22, 42, .06), (36, 28, .078), (47, 8, .040)], .040)): h.lock(path, w, n=8)
    for path, w in (([(-42, 40, .02), (-56, 28, .054), (-69, 4, .022)], .062), ([(-52, 50, .02), (-76, 34, .060), (-88, 8, .024)], .070), ([(-80, 60, .02), (-104, 36, .056), (-108, 8, .022)], .074)): h.lock(path, w, n=8)
    h.pair([(66, 16, .02), (71, 2, .024), (74, -19, .008)], .034, n=7)
    for path in ([(178, 60, .05), (186, 72, .10), (176, 80, .150)], [(168, 62, .05), (150, 72, .09), (128, 74, .125)]): h.lock(path, .028, n=7, prof=SMOOTH)

def spiky(h):
    h.scalp(EARS, .030); rng = np.random.default_rng(11)
    layers(h, [(.60, 1.0, .026, .046, 13), (.30, .86, .044, .052, 13)], n=8, swirl=6, fine=.4)
    def spike(az, el, size, w, lean, sweep=(0, 0, 0), forks=1):
        """กระจุกตั้ง: ช่อใหญ่แบนมีสัน โค้งตามแรงปัด และแฉกเล็กแตกข้าง"""
        base = skin(az, el, -.012)[0]; d = aim(az, el) * .8 + lean; d /= np.linalg.norm(d); sweep = np.array(sweep) + rng.uniform(-.02, .02, 3)
        up = np.array([0, .35, 1.]) if el > 50 else np.array([0, 1., .0]) + aim(az, el) * .4
        path = lambda k, o: [base + o * .5, base + d * size * k * .45 + aim(az, el) * .035 + o, base + d * size * k * .80 + sweep * .5 + o * 1.4, base + d * size * k + sweep * 1.4 + o * 1.7]
        h.lock(path(1, np.zeros(3)), w, w * .50, n=9, up=up, root=.95, peak=.26, sharp=1.35, bend=0, glow=(.35, .5)); off = np.cross(d, up); off /= np.linalg.norm(off)
        for s in (-1, 1)[:2 * forks]: h.lock(path(rng.uniform(.60, .80), off * s * w * .72), w * .52, w * .36, n=7, prof=SLIM, up=up, root=.9, peak=.25, sharp=1.35, bend=0)
    # แถวหน้าตั้งสูงแล้วโค้งไปหลัง แถวถัดไปลดหลั่นคลุมขวัญ ไม่มีวงโล่งกลางหัว
    for az, size, w in ((-58, .20, .066), (-36, .27, .078), (-12, .31, .084), (13, .30, .084), (37, .26, .078), (59, .20, .066)): spike(az, 38, size, w, (0, .70, .12), (.02, .03, -.06))
    for az, size, w in ((-80, .23, .076), (-42, .28, .086), (0, .30, .090), (42, .28, .086), (80, .23, .076)): spike(az, 58, size, w, (0, .50, -.12), (.01, 0, -.07))
    for az, size, w in ((-120, .24, .086), (-30, .27, .088), (30, .27, .088), (120, .24, .086)): spike(az, 78, size, w, (0, .30, -.50), (0, -.03, -.05))
    for az, el, size, w in ((150, 62, .24, .086), (-150, 62, .24, .086), (180, 50, .23, .086), (125, 46, .21, .076), (-125, 46, .21, .076), (155, 34, .20, .074), (-155, 34, .20, .074)): spike(az, el, size, w, (0, .12, -.40), (0, -.05, 0))
    for az, el, size, w in ((76, 32, .16, .054), (98, 36, .18, .060), (118, 26, .17, .060)):
        for s in (-1, 1): spike(s * az, el, size, w, (0, .10, -.35), (0, -.02, -.03), 0)
    for path, w in (([(-24, 38, .03), (-20, 28, .058), (-10, 11, .036)], .034), ([(-2, 40, .03), (2, 30, .064), (12, 14, .040)], .032), ([(24, 38, .03), (28, 27, .058), (38, 13, .034)], .032), ([(-44, 34, .03), (-44, 24, .050), (-37, 11, .030)], .030)): h.lock(path, w, n=7)
    h.pair([(56, 34, .02), (64, 14, .036), (72, -16, .010)], .040, n=8); h.pair([(72, 36, .02), (86, 24, .044), (98, 8, .022)], .046, n=7)

def curl(h, az, el, R, spin, lift, turns=1.75, slot=HAIR):
    """ลอนก้นหอยแบน ขดเข้าและนูนขึ้นตรงกลาง"""
    c = skin(az, el, lift)[0]; N = aim(az, el); X = np.cross([0, 1., .01], N); X /= np.linalg.norm(X); Y = np.cross(N, X)
    q = np.linspace(0, 1, 15); a = q * turns * 2 * np.pi * spin + az; r = R * (1 - .80 * q ** .85)
    h.tube(c + np.outer(np.cos(a) * r, X) + np.outer(np.sin(a) * r, Y) + np.outer(R * .62 * q ** .7, N), np.array([.20, .44, .46, .40, .34]) * R, slot, sides=5, up=N)
def coil(h, path, R, turns, spin=1, slot=HAIR, thick=.42, taper=(.55, 1, 1, .85, .35)):
    """ลอนสปริง: ริบบิ้นม้วนรอบเส้นทาง path (จุดจริง)"""
    n = int(turns * 7) + 3; c = spline(path, n); T = np.gradient(c, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; q = np.linspace(0, 1, n)
    N = gradient(_head, c); N -= (N * T).sum(1)[:, None] * T; N /= np.linalg.norm(N, axis=1)[:, None]; B = np.cross(T, N); a = q * turns * 2 * np.pi * spin; r = R * np.interp(q, np.linspace(0, 1, 5), taper)
    h.tube(c + (N * np.cos(a)[:, None] + B * np.sin(a)[:, None]) * r[:, None], np.interp(np.linspace(0, 1, 7), q, r) * thick * 1.45, slot, sides=4)

def curly(h):
    line = {0: 26, 30: 24, 50: 14, 68: -6, 84: -8, 110: -22, 150: -34, 180: -36}; rng = np.random.default_rng(3); h.scalp(line, .062)
    # ลอนสปริงแผ่จากขวัญซ้อนสามชั้น ชั้นนอกสั้นกว่า ทรงจึงฟูกลมแต่เห็นเกลียวทุกเส้น
    reach = {0: 100, 30: 98, 55: 90, 75: 78, 95: 78, 115: 90, 140: 90, 180: 86}; keys = sorted(reach)
    for a, c, up, n in ((.60, 1.02, .058, 19), (.32, .76, .078, 15), (.05, .46, .094, 9)):
        for i, b in enumerate(np.linspace(-180, 180, n, endpoint=False)):
            b += rng.uniform(-6, 6); L = np.interp(abs(b), keys, [reach[k] for k in keys]); d = np.linspace(a, c * rng.uniform(.95, 1.05), 3) * L; side = rng.uniform(-9, 9)
            coil(h, [skin(*from_whorl((178, 66), b + side * k, x), up + .012 * (k == 1))[0] for k, x in enumerate(d)], .046 * rng.uniform(.9, 1.15), rng.uniform(3.3, 3.9), rng.choice([-1, 1]), slot=[HAIR, MID][int(rng.random() < .35)])
    for az, el, R, s in ((-34, 25, .052, 1), (-14, 20, .060, -1), (9, 24, .056, 1), (30, 20, .054, -1), (-51, 17, .046, -1), (49, 15, .046, 1)): curl(h, az, el, R, s, .046)
    for az, y, L in ((70, .02, .15), (-70, .03, .14), (128, -.10, .16), (-128, -.10, .15), (156, -.13, .16), (-156, -.13, .15), (180, -.14, .17)):
        r = .375 if abs(az) < 90 else .335; coil(h, [hang(az, y, r), hang(az, y - L * .5, r + .012), hang(az, y - L, r - .01)], .032, 3.0, 1 if az > 0 else -1)

def middle(h):
    h.scalp({0: 38, 12: 34, 30: 30, 46: 24, 62: 8, 80: -8, 110: -22, 150: -36, 180: -38}, .024)
    layers(h, [(.52, 1.10, .032, .050, 14), (.26, .90, .050, .056, 13), (.02, .64, .066, .060, 11)], reach={0: 106, 30: 104, 50: 98, 64: 88, 80: 80, 105: 76}, spread=94, swirl=0, n=9, fine=.5)
    # ม่านผมสองข้างแยกจากรอยแสก โค้งผ่านขมับแล้วสะบัดปลายออก
    for path, w in (([(8, 78, .03), (62, 60, .086), (92, 26, .078), (100, -4, .070), (106, -22, .064)], .070), ([(4, 66, .03), (38, 56, .094), (72, 28, .086), (84, -4, .072), (90, -24, .082)], .070),
                    ([(2, 52, .025), (24, 47, .088), (54, 27, .084), (68, -2, .062), (76, -24, .070)], .060), ([(1, 41, .020), (15, 37, .068), (36, 23, .070), (50, 2, .050), (58, -14, .054)], .042)):
        h.pair(path, w, n=11, prof=FINE, glow=(.28, .42))
        for d in (-4, 5): h.strands([[(s * (p[0] + d * i / 4), p[1] + d * .6, p[2] + .004) for i, p in enumerate(path[:-1])] for s in (-1, 1)], n=8, w=.014)
    h.pair([(150, 84, .03), (104, 66, .080), (112, 32, .076), (118, 0, .054)], .074, n=10, prof=FINE); h.pair([(170, 72, .04), (140, 62, .080), (130, 34, .076), (134, 6, .056)], .070, n=10, prof=FINE)
    h.pair([(4, 40, .03), (14, 30, .070), (24, 17, .052), (30, 5, .046)], .020, n=8, prof=SMOOTH)
    h.pair([(150, 0, .03), (152, -24, .046), (150, -46, .052)], .034, n=8)

STYLES = dict(short=short, spiky=spiky, curly=curly, middle=middle)
