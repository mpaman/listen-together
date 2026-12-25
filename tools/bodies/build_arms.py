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

def _melee(name, add):
    """รูปทรงอาวุธประชิดแยกไปไฟล์ arms_melee.py ไฟล์นี้จะได้ไม่ยาวเกิน"""
    import arms_melee
    getattr(arms_melee, name)(add, blade, ring, grip)
def sword(add): _melee('sword', add)
def dagger(add): _melee('dagger', add)
def hammer(add): _melee('hammer', add)
def shard(c, w, tall):
    """ผลึกแปดหน้า ปลายแหลมบนล่าง"""
    c = np.array(c, float); return lambda p: ((np.abs(p[:, 0] - c[0]) + np.abs(p[:, 2] - c[2])) / w + np.abs(p[:, 1] - c[1]) / tall - 1) * w * .62 - .003
def leaf_at(a, b, wide, up, thick=.0065):
    """ใบไม้จากขั้ว a ถึงปลาย b หันหน้าไปทาง up"""
    a, b, up = np.array(a, float), np.array(b, float), np.array(up, float); y = b - a; L = np.linalg.norm(y); y /= L; x = np.cross(y, up); x /= np.linalg.norm(x); z = np.cross(x, y)
    def f(p):
        q = p - a; u, v, n = np.clip(q @ y / L, 0, 1), np.abs(q @ x), np.abs(q @ z); w = wide * np.sin(np.pi * u ** .7)
        return smax2(np.maximum((v - w) * .75, np.maximum(-(q @ y), q @ y - L)), n - thick * (1.35 - .6 * np.minimum(v / wide, 1)), .004)
    return f
def coil(lo, hi, r, turns, thick, start=0., n=0):
    """เถาหรือเส้นพันรอบแกนตั้ง r เป็นตัวเลขหรือ (ล่าง, บน)"""
    t = np.linspace(0, 1, n or int(turns * 11) + 2); a = start + t * turns * 2 * np.pi; r = np.interp(t, (0, 1), r) if isinstance(r, tuple) else r
    return tube(np.stack([np.cos(a) * r, lo + (hi - lo) * t, np.sin(a) * r], 1), thick)

def staff(add):
    a = np.linspace(0, 1, 60); twist = lambda s: np.stack([.016 * np.cos(a * 22 + s), -.54 + a * 1.32, .016 * np.sin(a * 22 + s)], 1)
    knots = [ball((.022, y, z), (.030, .040, .030)) for y, z in ((.300, .010), (-.330, -.012), (.560, -.014))]
    add(union(tube(twist(0), .025), tube(twist(np.pi), .025), *knots, k=.014), 0, 1500, sym=False)
    # จันทร์เสี้ยวเซาะร่อง ฝังพลอย มีหนามนอก
    moon = [(0, .765, 0), (.105, .800, 0), (.185, .890, 0), (.205, 1.010, 0), (.160, 1.130, 0), (.085, 1.205, 0)]; size = [.030, .036, .036, .031, .021, .005]
    horn = mirror(union(tube([(.196, .920, 0), (.262, .985, 0), (.275, 1.060, 0)], [.022, .016, .004]), tube([(.150, .840, 0), (.215, .838, 0), (.250, .872, 0)], [.020, .013, .004])))
    groove = both(mirror(tube([(x * 1.0, y, r + .004) for (x, y, _), r in zip(moon[1:5], size[1:5])], [.004, .010, .009, .003])))
    add(minus(union(mirror(tube(moon, size)), horn, k=.014), groove, k=.004), 1, 1500)
    add(union(both(mirror(union(ball((.188, .895, .034), (.017, .020, .011)), ball((.112, .802, .034), (.013, .014, .010))))), k=0), 4, 420)
    # ลูกแก้วในกรงเล็บ พร้อมวงแหวนลอยเอียง
    add(ball((0, 1.000, 0), (.092, .092, .092)), 2, 380)
    claws = [tube([(.030 * np.cos(t), .795, .030 * np.sin(t)), (.082 * np.cos(t), .868, .082 * np.sin(t)), (.098 * np.cos(t), .945, .098 * np.sin(t)), (.082 * np.cos(t), 1.010, .082 * np.sin(t))], [.017, .015, .011, .004]) for t in np.radians((45, 135, 225, 315))]
    add(union(*claws, ball((0, .790, 0), (.052, .030, .052)), k=.010), 1, 620)
    t = np.linspace(0, 2 * np.pi, 33)[:-1]; add(tube(np.stack([.142 * np.cos(t), 1.000 + .060 * np.sin(t), .142 * np.sin(t)], 1), .0075, closed=True), 1, 420, sym=False)
    # ผลึกลอยสามชิ้น
    add(union(shard((.318, 1.075, 0), .024, .052), shard((-.318, 1.020, .02), .021, .046), shard((0, 1.232, 0), .021, .044), shard((.336, .945, .03), .014, .028)), 4, 220, sym=False)
    # ปลอกทองร้อยหมุด และเถาพันด้าม
    add(union(ring(.735, .046, .018), ring(.690, .040, .010), ring(.640, .042, .014), cone((0, .640, 0), (0, .735, 0), .037, .040), *[ball((.043 * np.cos(q), .665, .043 * np.sin(q)), .010) for q in np.linspace(0, 6.28, 7)[:-1]], k=.005), 1, 620)
    add(union(ring(-.500, .036, .014), ring(-.440, .034, .010), cone((0, -.44, 0), (0, -.53, 0), .034, .038), cone((0, -.53, 0), (0, -.60, 0), .036, .006), k=.008), 1, 420)
    vine = coil(.150, .620, (.044, .040), 2.6, .0085, .6); leaves = []
    for y, q in ((.215, 1.0), (.300, 3.6), (.385, 0.0), (.470, 2.6), (.550, 5.2)):
        o = np.array([np.cos(q), 0, np.sin(q)]); leaves.append(leaf_at(o * .040 + [0, y, 0], o * .086 + [0, y + .062, 0], .021, np.array([o[0], -.6, o[2]])))
    add(union(vine, *leaves), 5, 900, sym=False)
    add(grip(-.105, .115, .038, 7), 3, 640); add(union(ring(-.112, .040, .012), ring(.122, .040, .012)), 1, 320)
def bow(add):
    # ปลายคันอยู่ที่ (0, ±.608, -.114) ตรงกับสายที่วาดใน lounge-model.js
    s = lambda f: union(f, lambda p: f(p * [1, -1, 1]), k=.01)
    limb = [(0, .060, .012), (0, .170, .050), (0, .310, .044), (0, .450, -.020), (0, .560, -.090), (0, .625, -.110), (0, .680, -.078)]
    ys, zs = np.array(limb)[:, 1], np.array(limb)[:, 2]; thick = [.036, .037, .032, .026, .021, .017, .009]; rr = lambda y: np.interp(y, ys, thick); zz = lambda y: np.interp(y, ys, zs)
    # คันไม้เซาะร่องสองข้าง มีสันกลาง
    body = s(union(tube(limb, thick), box((0, .100, .020), (.026, .050, .030), .018), k=.014)); carve = s(mirror(tube([(rr(y) + .002, y, zz(y)) for y in (.165, .230, .300, .370, .440)], [.004, .010, .011, .009, .003])))
    add(minus(body, carve, k=.005), 0, 1500)
    # ลายทองขดด้านหน้าคัน
    y = np.linspace(.190, .385, 16); add(s(tube([(.014 * np.sin(k * 2.1), v, zz(v) + rr(v) * np.sqrt(1 - (.4 * np.sin(k * 2.1)) ** 2) + .001) for k, v in enumerate(y)], .0072)), 1, 800, sym=False)
    hoops = [tube([(rr(v) * 1.06 * np.cos(q), v + .010 * np.sin(q), zz(v) + rr(v) * 1.06 * np.sin(q)) for q in np.linspace(0, 6.28, 15)[:-1]], w, closed=True) for v, w in ((.120, .012), (.152, .009), (.415, .009), (.440, .011), (.535, .009))]
    add(s(union(*hoops)), 1, 1300)
    # ปลายเขาสัตว์ สวมปลอกทอง คล้องห่วงสาย
    add(s(union(tube([(0, .612, -.108), (0, .655, -.100), (0, .690, -.070)], [.021, .016, .006]), k=0)), 4, 340); add(s(ball((0, .592, -.104), (.026, .016, .026))), 1, 260)
    add(s(union(*[tube([(.024 * np.cos(q), v + .006 * np.sin(q), -.108 + .024 * np.sin(q)) for q in np.linspace(0, 6.28, 13)[:-1]], .0075, closed=True) for v in (.612, .627)], ball((0, .606, -.128), .0095))), 5, 560)
    # ด้ามหนัง ด้ายหัวท้าย ที่วางลูกธนู และพลอยหน้าด้าม
    add(grip(-.082, .082, .034, 6), 2, 640); add(s(union(*[ring(v, .037, .0068) for v in (.086, .098)])), 5, 420)
    add(union(ball((0, .118, .058), (.017, .021, .012)), ball((0, -.118, .058), (.017, .021, .012))), 6, 220); add(box((.036, .108, .012), (.020, .0085, .020), .007), 2, 120, sym=False)
    # เถากับใบพันคัน
    vine = tube([(rr(v) * 1.10 * np.cos(q), v, zz(v) + rr(v) * 1.10 * np.sin(q)) for v, q in zip(np.linspace(.170, .400, 18), np.linspace(.3, 9.2, 18))], .0068); L = []
    for v, q in ((.205, .3), (.262, 2.8), (.318, -.1), (.372, 3.3)):
        o = np.array([np.cos(q), 0, np.sin(q)]); at = o * rr(v) + [0, v, zz(v)]; L.append(leaf_at(at, at + o * .046 + [0, .066, .004], .021, (0, -.45, 1)))
    add(s(union(vine, *L)), 3, 1200, sym=False)
    # พู่ขนนกกับลูกปัดห้อยปลายล่าง
    add(leaf_at((.030, -.492, -.036), (.044, -.610, -.030), .019, (0, 0, 1), .0055), 7, 130, sym=False); add(union(ball((.028, -.470, -.036), .0125), ball((.029, -.490, -.036), .010)), 6, 160, sym=False)
TONES = dict(
    sword=[['#dfe6f2', 'steel'], ['#e8b64c', 'gold'], ['#5a3426', 'leather'], ['#9fd4ff', 'glow', .35], ['#ff4454', 'gem', .3]],
    dagger=[['#a9b1c9', 'steel'], ['#6f7396', 'steel'], ['#2f2738', 'leather'], ['#c07bff', 'glow', .6], ['#b05cff', 'gem', .4], ['#f1f5fd', 'steel'], ['#dcae52', 'gold'], ['#8c6a9c', 'leather']],
    hammer=[['#c3cbda', 'steel'], ['#56617d', 'steel'], ['#e8b64c', 'gold'], ['#7a4a2c', 'plastic'], ['#ffb84d', 'glow', .7], ['#4a2d22', 'leather']],
    staff=[['#7d5233', 'wood'], ['#e8b64c', 'gold'], ['#74e6ff', 'gem', .7], ['#5d3d80', 'leather'], ['#c79bff', 'gem', .55], ['#7fc46a', 'satin']],
    bow=[['#96603a', 'wood'], ['#e8b64c', 'gold'], ['#4b2f22', 'leather'], ['#6dbb5e', 'satin'], ['#efe2c6', 'plastic'], ['#f3e6c4', 'cloth'], ['#7df0a8', 'gem', .5], ['#e05a40', 'satin']])
if __name__ == '__main__':
    ARGS = sys.argv[sys.argv.index('--') + 1:]
    for kind in ARGS[1:]:
        w = Wear('weapon', kind, 'm', TONES[kind])
        globals()[kind](lambda f, slot, n, sym=True: w.add(f, slot, n, LO, HI, .0068, rigid='hips', sym=sym, name='weapon'))
        print('BUILT weapon', kind, w.save(os.path.join(ARGS[0], f'weapon-{kind}.bin'), lambda p: np.full(len(p), 9.)))
