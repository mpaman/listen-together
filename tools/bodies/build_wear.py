"""ชุดทั้งตัว · blender ... --python build_wear.py -- <โฟลเดอร์ออก> <ชื่อชุด>-<m|f> ...
สีหนึ่งช่อง = [สี, เนื้อผ้า, เรืองแสง, กลุ่มสีแยกฝั่งในลานประลอง, ลาย]"""
import sys, os, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fit_street import *
from fit_sport import *
from fit_party import *
from fit_festive import *
from fit_melee import *
from fit_ranged import *

FASHION = dict(base=base, hoodie=hoodie, denim=denim, flannel=flannel, jersey=jersey, track=track, hoops=hoops, suit=suit, gown=gown, glam=glam, santa=santa, songkran=songkran, pajama=pajama)
CLASSES = dict(sword=sword, dagger=dagger, hammer=hammer, bow=bow, staff=staff)
GLOVED = {'sword', 'dagger', 'hammer', 'bow'}
OUTFITS = {**FASHION, **CLASSES}

if __name__ == '__main__':
    ARGS = sys.argv[sys.argv.index('--') + 1:]
    for job in ARGS[1:]:
        t0 = time.time(); name, sex = job.rsplit('-', 1)
        print('BUILT', job, OUTFITS[name](sex).save(os.path.join(ARGS[0], f'{name}-{sex}.bin'), **({'gloves': True} if name in GLOVED else {})), round(time.time() - t0, 1), 's')
