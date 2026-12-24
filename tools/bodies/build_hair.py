"""ทรงผมแปดแบบ ใส่ได้ทั้งสองเพศ · blender ... --python build_hair.py -- <โฟลเดอร์ออก> <ชื่อทรง...>"""
import sys, os, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from wear import *
rng = np.random.default_rng(7)
LO, HI = (-.62, .55, -.62), (.62, 2.16, .55)

def cap(r=.030, top=.17, nape=-.25, front=.34, back=-.12):
    """ผมคลุมหัวถึงแนวไรผม เว้นรอบหู"""
    n = np.array([0, -(front - back), top - nape]); at = SKULL + [0, top, front - .012]
    f = cut(grow(H.head('m'), r), half(n, at), k=.03)
    return minus(f, mirror(ball(SKULL + [.375, -.085, .010], (.075, .085, .070))), k=.03)
def many(fs, k=.034): return union(*fs, k=k)
def fringe(spec, r=.030, root=66, k=.030):
    """ปอยหน้าม้า: (มุมโคน มุมปลาย ปลายสูงเท่าไร อ้วน)"""
    return many([lock([(a, root, r * .6), (a * .7 + b * .3, 50, r * 1.35), (a * .3 + b * .7, 34, r * 1.45), (b, el, r * .8)], [w * .8, w, w * .92, .012]) for a, b, el, w in spec], k)
def sides(el, w=.050, az=(68, 84), r=.024):
    return mirror(many([lock([(a, 48, r), (a, 22, r * 1.2), (a + 2, el, r * .6)], [w, w * .9, .014]) for a in az]))
def backs(el, n=5, w=.080, r=.028, flick=.02, start=30):
    a = np.linspace(105, 180, n)
    return mirror(many([lock([(x, start, r), (x, 0, r * 1.1), (x, el + 9, r), (x + (3 if i % 2 else -3), el, r + flick)], [w, w, w * .62, .013]) for i, x in enumerate(a)]))

def short():
    f = fringe([(20, 46, 17, .062), (4, 26, 13, .068), (-14, 4, 11, .070), (-32, -20, 13, .066), (-50, -44, 17, .058), (40, 62, 20, .052)])
    top = many([lock([(a, 60, .02), (a + 10, 74, .045), (a + 26, 82, .062)], [.075, .070, .020]) for a in range(0, 360, 60)])
    return union(cap(.034), f, top, sides(-4), backs(-33), k=.022), False, 3000

def spiky():
    out = []
    for az, el in [(a, e) for e, n, o in ((24, 11, 0), (48, 9, 18), (70, 6, 5)) for a in np.linspace(0, 360, n, endpoint=False) + o]:
        if np.cos(np.radians(az)) > .45 and el < 40: continue
        L = .115 + .03 * rng.random(); base = on_skull(az, el, .0); d = (base - SKULL) / np.linalg.norm(base - SKULL)
        d = d + np.array([.10 * np.sin(np.radians(az)), .55, -.12]); d /= np.linalg.norm(d)
        out.append(tube([base, base + d * L * .55, base + d * L], [.088, .056, .012]))
    f = fringe([(24, 40, 20, .058), (6, 16, 14, .062), (-10, -10, 11, .064), (-28, -36, 15, .060)], r=.034)
    return union(cap(.032), many(out, .03), f, sides(-6, .044), backs(-32, w=.07), k=.022), False, 3400

def curly():
    out = []; g = (1 + 5 ** .5) / 2
    for i in range(120):
        el = np.degrees(np.arcsin(1 - 2 * (i + .5) / 120)); az = (i * 360 / g) % 360; front = np.cos(np.radians(az))
        if el < 22 - 62 * (1 - front) or el < -30: continue
        out.append(ball(on_skull(az, el, .030 + .014 * rng.random()), .070 + .014 * rng.random()))
    return union(cap(.030), many(out, .022), k=.02), False, 3800

def middle():
    f = mirror(many([lock([(5, 70, .02), (22, 50, .045), (46, 24, .050), (66, -6, .040), (70, -20, .030)], [.060, .074, .066, .046, .012]),
                     lock([(14, 74, .02), (44, 50, .040), (68, 20, .045), (80, -14, .038), (86, -30, .028)], [.066, .080, .070, .050, .012])], .018))
    return union(cap(.034, nape=-.27), f, backs(-40, w=.082), sides(-24, .056, (84, 98)), k=.02), True, 3000

def bob():
    f = fringe([(a, a * 1.06, 14, .056) for a in (-46, -29, -12, 5, 22, 39)], r=.034)
    skirt = mirror(many([lock([(x, 34, .026), (x, 0, .030), (x, -26, .034), (x - 5, -46, .010)], [.070, .074, .068, .024]) for x in (72, 88, 104, 122, 142, 162, 180)], .034))
    return union(cap(.040, nape=-.27), f, skirt, k=.018), True, 3600

def _long(p):
    """ปลายผมยาวไปกับอก โคนไปกับหัว ก้มเงยแล้วผมไม่ทิ่มหลัง"""
    w = np.zeros((len(p), len(H.BONES))); t = ease(1.36, 1.08, p[:, 1]); w[:, H.IDX['head']] = 1 - t; w[:, H.IDX['chest']] = t; return w

def long():
    f = fringe([(a, a * 1.05, 14, .056) for a in (-46, -29, -12, 5, 22, 39)], r=.034)
    face = mirror(lock([(64, 40, .026), (72, 4, .034), (75, -30, .036), (74, -46, .026)], [.050, .046, .036, .012]))
    fall = []
    for i, x in enumerate((78, 98, 120, 142, 164, 180)):
        a = np.radians(x); low = np.array([np.sin(a) * .275, 0, np.cos(a) * .10 - .175])
        fall.append(tube([on_skull(x, 30, .034), on_skull(x, 0, .044), on_skull(x, -26, .050), low + [0, 1.13, 0], low * [.96, 1, 1.02] + [0, .93, -.012], low * [.82, 1, 1] + [0, .78 + .03 * (i % 2), 0]],
                         [.084, .090, .084, .078, .064, .014]))
    return union(cap(.040, nape=-.27), f, face, mirror(many(fall, .034)), k=.018), True, 4200

def pony():
    f = fringe([(30, 48, 18, .054), (14, 32, 15, .060), (-4, 12, 12, .062), (-22, -12, 15, .060), (-38, -36, 18, .054)], r=.032)
    combed = mirror(many([lock([(x, -20 if x > 90 else 20, .022), (x + (180 - x) * .35, 24, .034), (178, 44, .040)], [.060, .072, .050]) for x in (72, 92, 112, 138, 162)], .030))
    tie = SKULL + [0, .235, -.335]
    tail = union(*[tube([tie, tie + [s * .03, .055, -.10], tie + [s * .09, -.02, -.205], tie + [s * .085, -.20, -.235], tie + [s * .03, -.38 - .03 * (s == 0), -.175]], [.050, .080, .088, .068, .012]) for s in (-1, 0, 1)], k=.018)
    lockside = mirror(lock([(66, 36, .024), (75, 0, .030), (77, -32, .026)], [.044, .034, .010]))
    return union(cap(.034), f, combed, tail, lockside, k=.018), False, 3800

def buns():
    f = fringe([(a, a * 1.05, 14, .056) for a in (-44, -27, -10, 7, 24, 41)], r=.034)
    ring = [ball(SKULL + [.245 + .062 * np.cos(a), .350 + .056 * np.sin(a), -.075], (.066, .062, .082)) for a in np.linspace(0, 2 * np.pi, 7, endpoint=False)]
    side = mirror(many(ring + [ball(SKULL + [.245, .350, -.075], .092)], .034))
    lockside = mirror(lock([(66, 34, .024), (75, 0, .032), (77, -36, .028)], [.050, .042, .011]))
    comb = mirror(many([lock([(x, -26, .028), (x, 10, .036), (120, 48, .03)], [.056, .070, .060]) for x in (86, 108, 130, 152, 172)], .030))
    return union(cap(.034), f, side, lockside, comb, k=.018), False, 3800

def santa(w):
    """ผม เครา หนวด และหมวกของซานต้าในฉาก ผู้เล่นเลือกไม่ได้"""
    curls = lambda spots, r, lift: many([ball(on_skull(a, e, lift), r + .008 * rng.random()) for a, e in spots], .026)
    ring = [(a, e) for e in (-2, -18, -32) for a in np.linspace(84, 276, 13)]
    beard = [(a, e) for e, n in ((-40, 13), (-54, 11), (-68, 8)) for a in np.linspace(-78, 78, n)] + [(s * a, e) for s in (-1, 1) for a, e in ((70, -26), (76, -12), (80, 2))]
    chin = tube([on_skull(0, -52, .030), on_skull(0, -62, .070), SKULL + [0, -.470, .235]], [.110, .105, .030])
    add = lambda f, slot, n, h=.0095: w.add(f, slot, n, LO, HI, h, rigid='head', name='hair')
    add(union(minus(curls(ring, .066, .020), mirror(ball(SKULL + [.375, -.085, .010], (.060, .075, .060))), k=.02), curls(beard, .060, .012), chin, k=.03), 0, 3400)
    add(mirror(tube([on_skull(2, -19, .030), on_skull(16, -21, .036), on_skull(31, -17, .026), on_skull(38, -10, .016)], [.026, .034, .024, .006])), 0, 500, .008)
    brim = tube([on_skull(a, 27 - 8 * (1 - np.cos(np.radians(a))) / 2, .036) for a in np.linspace(0, 360, 33)[:-1]], .056, closed=True)
    hat = cut(grow(H.head('m'), .046), half((0, -1, -.10), SKULL + [0, .150, 0]), k=.02)
    tip = tube([SKULL + [0, .26, -.02], SKULL + [.02, .45, -.05], SKULL + [.12, .56, -.12], SKULL + [.27, .50, -.18], SKULL + [.36, .36, -.20]], [.270, .185, .125, .082, .045])
    w.add(union(hat, tip, k=.05), 1, 2200, LO, HI, .0095, rigid='head', name='hair', sym=False); add(brim, 2, 1100)
    w.add(ball(SKULL + [.375, .315, -.20], .068), 2, 300, LO, HI, .008, rigid='head', name='hair', sym=False)

STYLES = dict(short=short, spiky=spiky, curly=curly, middle=middle, bob=bob, long=long, pony=pony, buns=buns)
if __name__ == '__main__':
    ARGS = sys.argv[sys.argv.index('--') + 1:]
    for name in ARGS[1:] or STYLES:
        if name == 'santa':
            w = Wear('hair', name, 'm', [['#fbf7ef', 'knit', 0, 'fixed'], ['#c9282f', 'knit'], ['#fff7ec', 'knit']]); santa(w)
            print('BUILT santa', w.save(os.path.join(ARGS[0], 'hair-santa.bin'), H.head('m'))); continue
        t0 = time.time(); f, sym, tris = STYLES[name]()
        w = Wear('hair', name, 'm', [['#5a3524', 'hair'], ['#e25b6b', 'cloth']])
        w.add(f, 0, tris, LO, HI, .0105, rigid=None if name == 'long' else 'head', sym=sym, weigh=_long if name == 'long' else None, name='hair')
        if name == 'pony': w.add(ball(SKULL + [0, .240, -.350], (.072, .062, .036)), 1, 160, LO, HI, .008, rigid='head', name='hair')
        print('BUILT', name, w.save(os.path.join(ARGS[0], f'hair-{name}.bin'), H.head('m')), round(time.time() - t0, 1), 's')
