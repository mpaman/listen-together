"""ชิ้นเกราะที่หลายอาชีพใช้ร่วมกัน"""
import numpy as np
from parts import *
from cut_kit import *

def pauldron(size=(.112, .088, .118), at=(.030, .030, 0), grow_by=0, rim=False):
    """เกราะไหล่ครึ่งลูก · rim = ขอบทองที่อยู่บนปากเกราะพอดี"""
    c = SHOULDER + np.array(at); size = np.array(size); plane = lambda p: (p - c) @ np.array([-.45, -.89, 0]) - .012; dome = ball(c, size + grow_by)
    if rim: return mirror(cut(shell(dome, -.012, .009), lambda p: np.abs(plane(p)) - .012, k=.007))
    return mirror(cut(minus(dome, ball(c - [.018, .030, 0], size - .016)), plane, k=.012))
def laced(g, ys, wide=.030):
    return union(*[tube([on(g, s * wide, y + .010, .003), on(g, 0, y, .006), on(g, -s * wide, y - .010, .003)], .0065) for y in ys for s in (-1, 1)])
def greave(sex, r, lo, hi): return cut(shell(mirror(H.leg(sex)), .008, r), below(hi), above(lo), k=.012)
def knee_w(p):
    w = np.zeros((len(p), len(H.BONES)))
    for s, k in (('l', p[:, 0] >= 0), ('r', p[:, 0] < 0)): w[k, H.IDX['kneehalf' + s]] = 1
    return w
def chest_w(p):
    w = np.zeros((len(p), len(H.BONES))); w[:, H.IDX['chest']] = 1; return w
