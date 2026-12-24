"""ชุดทั้งตัว · blender ... --python build_wear.py -- <โฟลเดอร์ออก> <ชื่อชุด>-<m|f> ..."""
import sys, os, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from wear import *

def base(sex):
    """ชุดรองพื้น เสื้อกล้ามกับกางเกงขาสั้น ใช้ตอนตรวจร่างเปล่า"""
    w = Wear('outfit', 'base', sex, [['#f3efe8', 'knit'], ['#5b6b86', 'cloth']])
    neckline = ball((0, 1.21, .03), (.120, .125, .17))
    top = cloth(shirt_base(sex), .010, above(.56), holes=[neckline, mirror(grow(ball(SHOULDER + [.030, -.030, 0], (.085, .115, .30)), 0)), mirror(lambda p: .245 - p[:, 0])])
    w.add(top, 0, 2200)
    w.add(cloth(pants_base(sex), .017, below(.655), above(.285)), 1, 2400)
    w.add(hoop(.640, H.np.interp(.64, [.56, .66], [.21, .186] if sex == 'm' else [.21, .172]) + .012, .146 if sex == 'm' else .136, .011), 0, 400)
    return w
OUTFITS = dict(base=base)

if __name__ == '__main__':
    ARGS = sys.argv[sys.argv.index('--') + 1:]
    for job in ARGS[1:]:
        t0 = time.time(); name, sex = job.rsplit('-', 1)
        print('BUILT', job, OUTFITS[name](sex).save(os.path.join(ARGS[0], f'{name}-{sex}.bin')), round(time.time() - t0, 1), 's')
