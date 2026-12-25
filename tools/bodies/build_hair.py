"""ทรงผมแปดแบบและผมซานต้า ใส่ได้ทั้งสองเพศ · blender ... --python build_hair.py -- <โฟลเดอร์ออก> <ชื่อทรง...>
เครื่องมืออยู่ใน hair_kit.py · ทรงอยู่ใน hair_short.py และ hair_long.py"""
import sys, os, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hair_short, hair_long
from hair_kit import Hair

STYLES = {**hair_short.STYLES, **hair_long.STYLES}
if __name__ == '__main__':
    ARGS = sys.argv[sys.argv.index('--') + 1:]
    for name in ARGS[1:] or STYLES:
        t0 = time.time(); make = STYLES[name]; h = Hair(name, *getattr(make, 'tones', ())); make(h)
        print('BUILT', name, h.save(ARGS[0]), round(time.time() - t0, 1), 's')
