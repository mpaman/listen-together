"""อาวุธห้าอาชีพ · blender ... --python build_arms.py -- <โฟลเดอร์ออก> sword dagger hammer bow staff
จุดจับอยู่ที่ (0,0,0) ปลายชี้ +y · ความยาวเท่าอาวุธเดิม ระยะตีและเอฟเฟกต์จึงไม่ขยับ"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from wear import *

LO, HI = (-.46, -.64, -.40), (.46, 1.30, .40)
def blade(rows, soft=.005):
    """ใบมีดหน้าตัดข้าวหลามตัด: rows = (กลางใบ x, สูง y, กว้างครึ่ง, หนาครึ่ง)"""
    rows = np.array(rows, float); ys = rows[:, 1]
    def f(p):
        y = np.clip(p[:, 1], ys[0], ys[-1]); c, w, t = (np.interp(y, ys, rows[:, i]) for i in (0, 2, 3))
        w, t = np.maximum(w, .004), np.maximum(t, .003); d = (np.abs(p[:, 0] - c) / w + np.abs(p[:, 2]) / t - 1) * (w * t / np.hypot(w, t))
        return np.maximum(d, np.maximum(ys[0] - p[:, 1], p[:, 1] - ys[-1])) - soft
    return f
def ring(y, r, thick, axis='y'):
    a = np.linspace(0, 2 * np.pi, 24, endpoint=False)
    pts = [(r * np.cos(t), y, r * np.sin(t)) if axis == 'y' else (r * np.cos(t), y + r * np.sin(t), 0) for t in a]
    return tube(pts, thick, closed=True)
def grip(lo, hi, r=.033, n=9):
    """ด้ามพันหนังเป็นเกลียว"""
    t = np.linspace(0, 1, n * 10); a = t * n * 2 * np.pi
    return union(cone((0, lo, 0), (0, hi, 0), r, r), tube(np.stack([np.cos(a) * r, lo + (hi - lo) * t, np.sin(a) * r], 1), .0085), k=.006)
def both(f): return union(f, lambda p: f(p * [1, 1, -1]))
def gem(at, r): return both(ball(at, r))

def sword(add):
    add(blade([(0, .20, .060, .024), (0, .30, .078, .028), (0, .42, .064, .026), (0, .95, .054, .022), (0, 1.08, .038, .016), (0, 1.17, .003, .004)]), 0, 1500)
    add(both(tube([(0, .27, .026), (0, .60, .025), (0, .90, .021)], [.011, .009, .003])), 3, 260)
    wing = mirror(union(tube([(0, .195, 0), (.10, .185, 0), (.19, .225, 0), (.235, .315, 0)], [.040, .036, .028, .010]), tube([(.10, .195, 0), (.135, .265, 0), (.130, .325, 0)], [.024, .018, .006]), k=.02))
    add(union(wing, ball((0, .200, 0), (.066, .066, .046)), k=.02), 1, 1300)
    add(gem((0, .205, .040), (.034, .036, .018)), 4, 300); add(grip(-.150, .160), 2, 900)
    add(union(ball((0, -.195, 0), (.050, .054, .050)), ring(-.150, .036, .012), ring(.150, .038, .012), k=.008), 1, 600); add(ball((0, -.215, .034), (.020, .022, .016)), 4, 120)
def dagger(add):
    add(blade([(0, .150, .042, .020), (-.014, .27, .058, .022), (.002, .42, .050, .019), (.050, .56, .032, .013), (.118, .665, .003, .003)]), 0, 1200)
    add(both(tube([(-.004, .21, .021), (-.012, .33, .021), (.016, .47, .016), (.060, .570, .011)], [.008, .009, .007, .003])), 3, 260)
    add(union(tube([(-.120, .225, 0), (-.075, .155, 0), (0, .140, 0), (.080, .150, 0), (.140, .190, 0)], [.007, .024, .032, .024, .007]), ball((0, .145, 0), (.044, .036, .040)), k=.012), 1, 800, sym=False)
    add(gem((0, .148, .036), (.022, .022, .014)), 4, 200); add(grip(-.125, .115, .030, 8), 2, 800); add(union(ring(-.172, .038, .012, 'z'), ball((0, -.130, 0), (.034, .024, .034)), k=.008), 1, 500)
def hammer(add):
    head = box((0, .735, 0), (.265, .150, .150), .060); cap = mirror(box((.300, .735, 0), (.070, .182, .182), .050))
    add(head, 1, 1200); add(cap, 0, 1300); add(mirror(union(*[box((x, .735, 0), (.018, .172, .172), .016) for x in (.215,)])), 2, 700)
    add(both(union(ring_z := tube([(.098 * np.cos(a), .735 + .098 * np.sin(a), .150) for a in np.linspace(0, 6.28, 25)[:-1]], .017, closed=True))), 2, 700)
    bolt = [(.030, .800, .160), (-.022, .745, .160), (.022, .728, .160), (-.030, .668, .160)]
    add(both(tube(bolt, [.010, .017, .017, .005])), 4, 400)
    add(mirror(ball((.372, .735, 0), (.012, .100, .100))), 2, 500)
    add(union(tube([(0, .19, 0), (0, .60, 0)], [.036, .040]), k=0), 3, 500); add(grip(-.215, .185, .036, 11), 5, 1000)
    add(union(ring(.200, .042, .014), ring(.560, .046, .017), ball((0, .895, 0), (.060, .030, .060)), k=.008), 2, 600); add(ball((0, -.250, 0), (.054, .050, .054)), 2, 300)
def staff(add):
    a = np.linspace(0, 1, 60); twist = lambda s: np.stack([.016 * np.cos(a * 22 + s), -.54 + a * 1.32, .016 * np.sin(a * 22 + s)], 1)
    add(union(tube(twist(0), .025), tube(twist(np.pi), .025), k=.012), 0, 1900, sym=False)
    crescent = mirror(tube([(0, .765, 0), (.105, .800, 0), (.185, .890, 0), (.205, 1.010, 0), (.160, 1.130, 0), (.085, 1.205, 0)], [.030, .036, .036, .031, .021, .005]))
    add(union(crescent, mirror(tube([(.196, .920, 0), (.262, .985, 0), (.275, 1.060, 0)], [.022, .016, .004])), k=.014), 1, 1400)
    add(ball((0, 1.000, 0), (.098, .098, .098)), 2, 700); add(mirror(tube([(.035, .800, 0), (.060, .870, .050), (.040, .925, .078)], [.016, .013, .004])), 1, 300)
    add(union(ring(.735, .046, .020), ring(.640, .040, .013), ring(-.500, .036, .014), cone((0, -.52, 0), (0, -.60, 0), .032, .006), k=.008), 1, 800)
    add(union(ball((.300, .985, .0), .018), ball((-.300, .985, 0), .018)), 2, 200); add(grip(-.105, .115, .038, 7), 3, 800)
def bow(add):
    # ปลายคันอยู่ที่ (0, ±.608, -.114) ตรงกับสายที่วาดใน lounge-model.js
    s = lambda f: union(f, lambda p: f(p * [1, -1, 1]), k=.01)
    limb = [(0, .060, .012), (0, .170, .050), (0, .310, .044), (0, .450, -.020), (0, .560, -.090), (0, .625, -.110), (0, .680, -.078)]
    add(s(tube(limb, [.034, .034, .031, .026, .021, .017, .008])), 0, 1500)
    add(s(union(*[tube([(.0 + .034 * np.cos(t), y + .010 * np.sin(t), z + .034 * np.sin(t)) for t in np.linspace(0, 6.28, 15)[:-1]], .010, closed=True) for y, z in ((.120, .034), (.150, .046), (.400, .008), (.425, -.004))])), 1, 1300)
    leaf = lambda y, z, q: tube([(0, y, z), (.045 * q, y + .055, z + .028), (.020 * q, y + .125, z + .020)], [.010, .020, .004], flat=1.8, flat_axis=(1, 0, .4 * q))
    add(s(union(leaf(.200, .060, 1), leaf(.225, .060, -1), leaf(.270, .055, 1))), 3, 900, sym=False)
    add(s(ball((0, .610, -.112), (.026, .030, .026))), 1, 300); add(grip(-.090, .090, .034, 6), 2, 800)
TONES = dict(
    sword=[['#dfe6f2', 'steel'], ['#e8b64c', 'gold'], ['#5a3426', 'leather'], ['#9fd4ff', 'glow', .35], ['#ff4454', 'gem', .3]],
    dagger=[['#c9cfe2', 'steel'], ['#8b8fb0', 'steel'], ['#2a2434', 'leather'], ['#c07bff', 'glow', .6], ['#b05cff', 'gem', .4]],
    hammer=[['#c3cbda', 'steel'], ['#56617d', 'steel'], ['#e8b64c', 'gold'], ['#7a4a2c', 'plastic'], ['#ffb84d', 'glow', .7], ['#4a2d22', 'leather']],
    staff=[['#7b4e30', 'plastic'], ['#e8b64c', 'gold'], ['#74e6ff', 'gem', .7], ['#4a2f63', 'leather']],
    bow=[['#8a5430', 'plastic'], ['#e8b64c', 'gold'], ['#4b2f22', 'leather'], ['#5fae58', 'satin']])
if __name__ == '__main__':
    ARGS = sys.argv[sys.argv.index('--') + 1:]
    for kind in ARGS[1:]:
        w = Wear('weapon', kind, 'm', TONES[kind])
        globals()[kind](lambda f, slot, n, sym=True: w.add(f, slot, n, LO, HI, .0068, rigid='hips', sym=sym, name='weapon'))
        print('BUILT weapon', kind, w.save(os.path.join(ARGS[0], f'weapon-{kind}.bin'), lambda p: np.full(len(p), 9.)))
