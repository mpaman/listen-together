"""แว่นห้าแบบ · blender ... --python build_gear.py -- <โฟลเดอร์ออก> 1 2 3 4 5"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from wear import *
from hair_kit import Hair
EX, EY = .138, SKULL[1] - .060
LO, HI = (-.46, 1.36, -.12), (.46, 1.76, .46)
def curve(x, y, r=.030):
    """จุดหน้าผิวหน้า ลอยออกมา r"""
    f = H.head('m'); lo, hi = 0., .6
    for _ in range(24):
        m = (lo + hi) / 2; lo, hi = (m, hi) if f(np.array([[x, y, m]]))[0] < 0 else (lo, m)
    return np.array([x, y, lo + r])
_xs = np.linspace(0, .31, 32)
_zs = np.array([max(curve(x, EY + y)[2] for y in (-.075, -.04, 0, .04, .075)) for x in _xs])
def front(x):
    """ระนาบหน้าแว่นโค้งตามขวางอย่างเดียว กรอบกับเลนส์ใช้ระนาบเดียวกัน จึงไม่แยกออกจากกันตอนมองเฉียง"""
    z = np.interp(np.abs(x), _xs, _zs); mid = np.interp(.09, _xs, _zs); return np.where(z < mid, mid + (z - mid) * .72, z)
def on_front(x, y, back=0): return np.array([x, y, float(front(x)) - back])
def frame(shape, r, n=28): return tube([on_front(EX + x, EY + y) for x, y in (shape(a) for a in np.linspace(0, 2 * np.pi, n, endpoint=False))], r, closed=True)
def lens(g, shape, slot):
    """เลนส์สองข้างวาดเป็นแผ่นตรงตามขอบกรอบ ขอบจึงคมไม่เป็นฟันเลื่อย"""
    rim = np.array([shape(a) for a in np.linspace(0, 2 * np.pi, 40, endpoint=False)]); c = rim.mean(0); n = len(rim)
    for s in (1, -1):
        xy = np.vstack([c + (rim - c) * k for k in (1, .66, .33)] + [c[None]]) + [EX, EY]
        for back in (.001, .005):  # สองด้าน มองจากด้านหลังแล้วไม่โหว่
            v = np.column_stack([xy[:, 0] * s, xy[:, 1], front(xy[:, 0]) - back]); t = [(r * n + i, r * n + (i + 1) % n, (r + 1) * n + (i + 1) % n) for r in (0, 1) for i in range(n)] + [(r * n + i, (r + 1) * n + (i + 1) % n, (r + 1) * n + i) for r in (0, 1) for i in range(n)] + [(2 * n + i, 2 * n + (i + 1) % n, 3 * n) for i in range(n)]
            t = np.array(t); g.put(v, t if (s > 0) == (back < .003) else t[:, ::-1], slot)
def glint(g, shape, slot, bars=((-.004, .011), (.024, .0045))):
    """แถบแสงเฉียงปลายเรียวบนเลนส์ เส้นใหญ่คู่เส้นเล็ก"""
    rim = np.array([shape(a) for a in np.linspace(0, 2 * np.pi, 90, endpoint=False)]) * .80; n = np.array([.80, -.60]); d = np.array([.60, .80])
    for s in (1, -1):
        for at, w in bars:
            near = rim[np.abs(rim @ n - at) < .008] @ d; q = np.linspace(near.min(), near.max(), 9); r = w * np.sin(np.linspace(.10, np.pi - .10, 9)) ** .6
            xy = np.concatenate([d * q[:, None] + n * (at + e * r)[:, None] for e in (-1, 1)]) + [EX, EY]; v = np.column_stack([xy[:, 0] * s, xy[:, 1], front(xy[:, 0]) + .002])
            t = np.array([(i, 9 + i, 10 + i) for i in range(8)] + [(i, 10 + i, i + 1) for i in range(8)]); g.put(v, t if s > 0 else t[:, ::-1], slot)
HINGE = lambda x, y: (on_front(x, EY + y), SKULL + [.340, -.034, .215])
def arms(r, y=.012, x=.228):
    """ขาแว่นพาดเหนือหูแล้วงอลงหลังใบหู"""
    a, b = HINGE(x, y); return mirror(tube([a, b, SKULL + [.374, .012, .070], SKULL + [.376, .026, -.010], SKULL + [.366, .004, -.080], SKULL + [.352, -.052, -.104]], [r, r, r, r, r * 1.1, r * 1.35]))
def tips(r): return mirror(tube([SKULL + [.376, .026, -.012], SKULL + [.366, .004, -.080], SKULL + [.352, -.052, -.104]], [r, r * 1.1, r * 1.25]))
def bridge(r, y=.0, lift=.012): return tube([on_front(-.058, EY + y), on_front(0, EY + y + lift, -.004), on_front(.058, EY + y)], r)
def bevel(shape, r, k=.90):
    """ขอบในร่นเข้าไปหาหน้า กรอบจึงมีความลึก ไม่ใช่ลวดเส้นเดียว"""
    pts = [on_front(EX + x * k, EY + y * k, r * .9) for x, y in (shape(a) for a in np.linspace(0, 2 * np.pi, 28, endpoint=False))]; return tube(pts, r * .72, closed=True)
def pads(r=.0042):
    """แป้นจมูกมีก้านลวด"""
    nose = SKULL + [.036, -.078, .312]; return mirror(union(tube([on_front(.050, EY - .010), on_front(.041, EY - .022, .008), nose + [0, .004, .004]], r), ball(nose, (.0085, .015, .010)), k=.004))
def hinges(x, y, s=1.0):
    """บานพับและหมุดตรงมุมกรอบ"""
    a, b = HINGE(x, y); u = (b - a) / np.linalg.norm(b - a); return mirror(union(ball(a + u * .012, np.array((.013, .012, .012)) * s), ball(a + u * .034, np.array((.011, .013, .011)) * s), k=.004))
def spark(shape, r, a0=2.0, a1=2.75):
    """ประกายโค้งบนขอบเลนส์ใส ติดกับกรอบ"""
    pts = [on_front(EX + x * .86, EY + y * .86) for x, y in (shape(a) for a in np.linspace(a0, a1, 7))]; return tube(pts, [r * .3, r, r, r, r, r, r * .3])
round_ = lambda a: (.092 * np.cos(a), .092 * np.sin(a))
square = lambda a: (.098 * np.sign(np.cos(a)) * abs(np.cos(a)) ** .5, .076 * np.sign(np.sin(a)) * abs(np.sin(a)) ** .5)
pilot = lambda a: (.104 * np.cos(a) + .010 * np.sin(a) * -1, .086 * np.sin(a) * (1.12 if np.sin(a) < 0 else .82) + .004)
cat = lambda a: (.100 * np.cos(a) + .018 * max(0, np.sin(a)), .070 * np.sin(a) + .038 * max(0, np.cos(a)) ** 2 * (np.sin(a) > -.3))
sport = lambda a: (.128 * np.cos(a), .058 * np.sin(a) - .014 * np.cos(a) ** 2 * (np.sin(a) < 0))
def make(i):
    """คืน (สี, ชิ้นงาน) · ช่อง 0 กรอบ 1 เลนส์หรือประกาย 2 โลหะบานพับ 3 แป้นจมูกและปลายขา 4 แสงบนเลนส์"""
    metal, pad, shine = ['#cfd3dc', 'steel'], ['#f2d9c4', 'plastic'], ['#f4fbff', 'glow', .25]
    both = lambda f: mirror(f)
    if i == 1: return ['#e5aa50', 'gold'], [shine, metal, ['#7a4a2c', 'plastic']], [(union(both(frame(round_, .0088)), both(bevel(round_, .0075)), bridge(.0085), bridge(.006, .018, .010), arms(.0072), pads()), 0, 2600), (both(spark(round_, .0042)), 1, 220), (hinges(.228, .012, .8), 2, 260), (tips(.0115), 3, 420)]
    if i == 2: return ['#26232b', 'plastic'], [shine, metal, pad], [(union(both(frame(square, .0155)), both(bevel(square, .0135, .88)), bridge(.0125), arms(.0125)), 0, 2600), (both(spark(square, .0042, 2.15, 2.6)), 1, 200), (hinges(.232, .012, .72), 2, 260), (pads(.004), 3, 300)]
    if i == 3: return ['#e5aa50', 'gold'], [['#23342c', 'gem'], metal, ['#3a2a22', 'plastic'], ['#6f9a86', 'gem', .15]], [(union(both(frame(pilot, .0085)), both(bevel(pilot, .0070)), bridge(.0072), bridge(.0072, .050, .006), arms(.0072), pads()), 0, 2800), (lens, 1, pilot), (hinges(.232, .012, .8), 2, 260), (tips(.0115), 3, 420), (glint, 4, pilot)]
    if i == 4: return ['#7c2338', 'plastic'], [['#4a2436', 'gem'], ['#e5aa50', 'gold'], pad, ['#a0647e', 'gem', .15]], [(union(both(frame(cat, .0150)), both(bevel(cat, .0125, .88)), bridge(.0115, .012), arms(.0115, .030, .236)), 0, 2700), (lens, 1, cat), (hinges(.240, .034, .85), 2, 300), (pads(.004), 3, 300), (glint, 4, cat)]
    return ['#dfe4ee', 'steel'], [['#e07a2c', 'gem', .12], ['#5a6070', 'steel'], ['#2a2c34', 'rubber'], ['#ffd9a0', 'gem', .35]], [(union(both(frame(sport, .0095)), both(bevel(sport, .0085, .92)), bridge(.0125), arms(.0125)), 0, 2700), (lens, 1, sport), (hinges(.250, .006, .95), 2, 300), (union(tips(.0155), pads(.004), k=0), 3, 620), (glint, 4, sport)]
if __name__ == '__main__':
    ARGS = sys.argv[sys.argv.index('--') + 1:]
    for i in ARGS[1:]:
        first, rest, parts = make(int(i)); g = Hair(i, base=[first, *rest])
        for f, slot, n in parts:
            if callable(n): f(g, n, slot)
            else: g.solid(f, LO, HI, .0050 if slot else .0055, n, slot)
        print('BUILT glasses', i, g.save(ARGS[0], 'glasses'))
