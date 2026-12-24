"""แว่นห้าแบบ · blender ... --python build_gear.py -- <โฟลเดอร์ออก> 1 2 3 4 5"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from wear import *
EX, EY = .138, SKULL[1] - .060
LO, HI = (-.46, 1.36, -.12), (.46, 1.76, .46)
def curve(x, y, r=.030):
    """จุดหน้าผิวหน้า ลอยออกมา r"""
    f = H.head('m'); lo, hi = 0., .6
    for _ in range(24):
        m = (lo + hi) / 2; lo, hi = (m, hi) if f(np.array([[x, y, m]]))[0] < 0 else (lo, m)
    return np.array([x, y, lo + r])
def frame(shape, r, n=28): return tube([curve(EX + x, EY + y) for x, y in (shape(a) for a in np.linspace(0, 2 * np.pi, n, endpoint=False))], r, closed=True)
def lens(shape, thick=.006):
    pts = [shape(a) for a in np.linspace(0, 2 * np.pi, 48, endpoint=False)]; poly = np.array(pts) + [EX, EY]; mid = curve(EX, EY); c = poly.mean(0)
    edge = np.array([curve(*q)[2] for q in poly]).mean(); ang = np.arctan2(*(poly - c).T[::-1]); o = np.argsort(ang); rad = np.hypot(*(poly - c).T)[o]; ang = ang[o]
    def f(p):
        q = p[:, :2] - c; r = np.hypot(*q.T); R = np.interp(np.arctan2(q[:, 1], q[:, 0]), ang, rad, period=2 * np.pi); z = mid[2] + (edge - mid[2]) * (r / R) ** 2
        return smax2((r - R) * .8, np.abs(p[:, 2] - z) * .9 - thick, .004)
    return f
def arms(r, y=.012): return mirror(tube([curve(.228, EY + y, .026), SKULL + [.340, -.052, .215], SKULL + [.376, -.045, .05], SKULL + [.372, -.060, -.04]], r))
def bridge(r, y=.0, lift=.012): return tube([curve(-.058, EY + y), curve(0, EY + y + lift, .026), curve(.058, EY + y)], r)
round_ = lambda a: (.092 * np.cos(a), .092 * np.sin(a))
square = lambda a: (.098 * np.sign(np.cos(a)) * abs(np.cos(a)) ** .5, .076 * np.sign(np.sin(a)) * abs(np.sin(a)) ** .5)
pilot = lambda a: (.104 * np.cos(a) + .010 * np.sin(a) * -1, .086 * np.sin(a) * (1.12 if np.sin(a) < 0 else .82) + .004)
cat = lambda a: (.100 * np.cos(a) + .018 * max(0, np.sin(a)), .070 * np.sin(a) + .038 * max(0, np.cos(a)) ** 2 * (np.sin(a) > -.3))
sport = lambda a: (.128 * np.cos(a), .058 * np.sin(a) - .014 * np.cos(a) ** 2 * (np.sin(a) < 0))
def make(i):
    if i == 1: return [[['#e5aa50', 'gold']], [(union(mirror(frame(round_, .0085)), bridge(.008), arms(.007)), 0, 1500)]]
    if i == 2: return [[['#26232b', 'plastic']], [(union(mirror(frame(square, .0145)), bridge(.012), arms(.012)), 0, 1500)]]
    if i == 3: return [[['#e5aa50', 'gold'], ['#23342c', 'gem']], [(union(mirror(frame(pilot, .008)), bridge(.007), bridge(.007, .050, .006), arms(.007)), 0, 1500), (mirror(lens(pilot)), 1, 700)]]
    if i == 4: return [[['#7c2338', 'plastic'], ['#4a2436', 'gem']], [(union(mirror(frame(cat, .0145)), bridge(.011, .012), arms(.011, .03)), 0, 1500), (mirror(lens(cat)), 1, 700)]]
    return [[['#dfe4ee', 'steel'], ['#e07a2c', 'gem', .12]], [(union(mirror(frame(sport, .009)), bridge(.012), arms(.013)), 0, 1500), (mirror(lens(sport)), 1, 700)]]
if __name__ == '__main__':
    ARGS = sys.argv[sys.argv.index('--') + 1:]
    for i in ARGS[1:]:
        tones, parts = make(int(i)); w = Wear('glasses', i, 'm', tones)
        for f, slot, n in parts: w.add(f, slot, n, LO, HI, .0055, rigid='head', name='glasses')
        print('BUILT glasses', i, w.save(os.path.join(ARGS[0], f'glasses-{i}.bin'), H.head('m')))
