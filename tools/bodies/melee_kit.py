"""เครื่องมือเก็บรายละเอียดของชุดประชิด (ดาบ มีดคู่ ค้อน): ลายนูนบนผ้า หมุด ตะเข็บ หัวเข็มขัด โซ่ ขน และผ้าคลุมที่ติดบ่าจริง"""
import base64, os
import numpy as np
import human as H
import melee_mesh
from human import D, SHOULDER, ELBOW, BACKHAND, UPPER, at_arm
from pack import read, shade
from sdf import _near
near = _near
from parts import *
from cut_kit import *

UP = np.array([0, 1., 0]); Z = np.array([0, 0, 1.])

def keep(g, f):
    """คงป้ายบอกผิวที่ถูกคลุมไว้กับชิ้นที่ห่อใหม่"""
    for n in ('solid', 'outer'):
        if hasattr(f, n): setattr(g, n, getattr(f, n))
    return g
class Kit(Wear):
    """Wear ที่ตัดกรอบให้ชิ้นเล็ก (รายละเอียดหลายสิบชิ้นจึงไม่ทำให้คิดเงาซอกช้า) และใช้ตัวแปลงผิวที่ไม่ทิ้งสามเหลี่ยมพับ"""
    def __init__(self, name, sex, *tones):
        super().__init__('outfit', name, sex, list(tones)); self.ratio, self.budget = 1.0, 1.0
    def add(self, f, slot, tris=1500, lo=FULL[0], hi=FULL[1], *a, **k):
        if tuple(lo) != FULL[0]: f = keep(near(f, [lo, hi], 0), f)
        return super().add(f, slot, int(tris * self.ratio * self.budget), lo, hi, *a, **k)
    def put(self, f, slot, tris, pts, pad=.03, pair=False, h=.006, **k):
        """pts = จุดที่ชิ้นนี้กินถึง · pair = ปั้นข้างซ้ายข้างเดียวแล้วได้สองข้าง"""
        pts = np.asarray(pts, float).reshape(-1, 3); g = _near(f, pts, pad)
        lo, hi = pts.min(0) - pad, pts.max(0) + pad
        if pair:
            g = mirror(g); lo[0] = -hi[0]
        return self.add(g, slot, tris, tuple(lo - .012), tuple(hi + .012), h, sym=k.pop('sym', pair), **k)
    def save(self, out, body=None, **extra):
        """เหมือน Wear.save แต่ slot เป็นฟังก์ชันของ (จุด, ตั้งฉาก) ได้ และทิ้งผิวที่จมอยู่ในชิ้นอื่นซึ่งขยับไปด้วยกัน ได้สามเหลี่ยมคืนไปใช้กับส่วนที่เห็น"""
        body = body or H.body(self.sex); self.pack.meta.update(extra); merged = {}
        v, t, a, b = read(os.path.join(os.path.dirname(out), f'body-{self.sex}.bin'), 'body'); under = np.zeros(len(v), bool)
        for q in self.pieces:
            if hasattr(q['f'], 'solid'): under |= q['f'].solid(v) < -.0065  # ผิวใต้ผ้าลึกพอทั้งสามมุมไม่ต้องวาด
        self.pack.meta['cover'] = base64.b64encode(np.packbits(under[t[a:b]].all(1), bitorder='little').tobytes()).decode()
        for q in self.pieces:
            v, t, n = melee_mesh.mesh(q['f'], q['lo'], q['hi'], q['h'], q['tris'], q['sym'])
            hid = np.zeros(len(v), bool)
            for o in self.pieces:
                if o is not q and not hasattr(q['f'], 'solid') and moves(o) == moves(q) and o['name'] == q['name']: hid |= o['f'](v) < -.0072
            if moves(q) == 'skin' and not hasattr(q['f'], 'solid'): hid |= body(v) < -.010
            if moves(q) == 'skin': hid &= ~bends(v, self.sex)
            t = t[~hid[t].all(1)]; used, t = np.unique(t, return_inverse=True); v, n, t = v[used], n[used], t.reshape(-1, 3)
            ao = np.ones(len(v))
            for f in [o['f'] for o in self.pieces] + [body]: ao = np.minimum(ao, shade(f, v, n))
            slot = q['slot'](v, n) if callable(q['slot']) else np.full(len(v), q['slot'])
            merged.setdefault(q['name'], []).append((v, t, n, self.bones(q, v), slot, ao))
        for name, parts in merged.items():
            at = np.cumsum([0] + [len(x[0]) for x in parts]); join = lambda i: np.concatenate([x[i] for x in parts])
            self.pack.add(name, join(0), np.concatenate([x[1] + b for x, b in zip(parts, at)]), join(2), join(3), join(4), join(5))
        return self.pack.save(out)
    def bones(self, q, v):
        if q['weigh']: return q['weigh'](v)
        if not q['rigid']: return H.weights(v, self.sex, q['soft'])
        w = np.zeros((len(v), len(H.BONES))); b = q['rigid']
        if b in H.IDX: w[:, H.IDX[b]] = 1
        else: w[v[:, 0] >= 0, H.IDX[b + 'l']] = 1; w[v[:, 0] < 0, H.IDX[b + 'r']] = 1
        return w
def moves(q): return q['rigid'] or (q['weigh'].__qualname__ if q['weigh'] else 'skin')

# ---------- หาจุดบนผิว ----------
def ray(f, origin, dirs, far=.45):
    """จากกลางลำตัวหรือแขนขา พุ่งออกตาม dirs จนถึงผิวของ f"""
    o, d = np.broadcast_arrays(np.asarray(origin, float), np.asarray(dirs, float)); lo, hi = np.zeros(len(d)), np.full(len(d), far)
    for _ in range(22):
        m = (lo + hi) / 2; inside = f(o + d * m[:, None]) < 0; lo, hi = np.where(inside, m, lo), np.where(inside, hi, m)
    return o + d * lo[:, None]
def _pair(az, v): return (lambda a, b: (np.radians(a), b))(*np.broadcast_arrays(np.atleast_1d(np.asarray(az, float)), np.asarray(v, float)))
def around(f, az, y, out=0.):
    """จุดรอบลำตัว: az องศา 0 = หน้า 90 = ซ้ายของตัว · y เลขเดียวหรือรายจุด"""
    a, y = _pair(az, y); d = np.stack([np.sin(a), 0 * a, np.cos(a)], 1)
    return ray(f, np.stack([0 * a, y, 0 * a], 1), d) + d * out
def leg_pt(sex, az, y, r):
    """จุดบนขาซ้าย ลอยจากผิว r · az 0 = หน้า 90 = ด้านนอก"""
    a, y = _pair(az, y); d = np.stack([np.sin(a), 0 * a, np.cos(a)], 1); leg = H.leg(sex)
    return ray(lambda p: leg(p) - r, np.array([leg_at(sex, v) for v in y]), d)
def arm_pt(sex, az, t, r):
    """จุดบนแขนซ้ายที่ระยะ t จากไหล่ · az 0 = ด้านหลังมือ 90 = ด้านหน้า 180 = ด้านใน"""
    a, t = _pair(az, t); d = np.cos(a)[:, None] * BACKHAND + np.sin(a)[:, None] * Z; arm = H.arm(sex)
    return ray(lambda p: arm(p) - r, SHOULDER + t[:, None] * D, d)

# ---------- ลายแบนสองมิติ (u = ระยะตามแนวผ้า, y = ความสูง) ----------
def disc(c, r): return lambda u, y: np.hypot(u - c[0], y - c[1]) - r
def ring2(c, r, w): return lambda u, y: np.abs(np.hypot(u - c[0], y - c[1]) - r) - w
def path2(pts, w):
    pts = np.array(pts, float)
    def f(u, y):
        q = np.stack([u, y], 1); d = np.full(len(q), 9.)
        for a, b in zip(pts[:-1], pts[1:]):
            ab = b - a; t = np.clip((q - a) @ ab / max(ab @ ab, 1e-12), 0, 1); d = np.minimum(d, np.hypot(*(q - a - t[:, None] * ab).T))
        return d - w
    return f
def poly(pts, r=.0):
    """หลายเหลี่ยมมุมมน r"""
    pts = np.array(pts, float); nxt = np.roll(pts, -1, 0)
    def f(u, y):
        q = np.stack([u, y], 1); d = np.full(len(q), 9.); inside = np.zeros(len(q), bool)
        for a, b in zip(pts, nxt):
            ab = b - a; t = np.clip((q - a) @ ab / max(ab @ ab, 1e-12), 0, 1); d = np.minimum(d, np.hypot(*(q - a - t[:, None] * ab).T))
            cross = (a[1] > y) != (b[1] > y); inside ^= cross & (u < (b[0] - a[0]) * (y - a[1]) / ((b[1] - a[1]) or 1e-12) + a[0])
        return np.where(inside, -d, d) - r
    return f
def outline(f, w): return lambda u, y: np.abs(f(u, y) + w) - w
def mir2(f): return lambda u, y: f(np.abs(u), y)
def any2(*fs): return lambda u, y: np.min([f(u, y) for f in fs], 0)
def both2(*fs): return lambda u, y: np.max([f(u, y) for f in fs], 0)
def turned(p, az=0):
    a = np.degrees(np.arctan2(p[:, 0], p[:, 2])) - az; return np.radians((a + 180) % 360 - 180) * np.hypot(p[:, 0], p[:, 2])
def art(outer, shape, out=.0085, inner=-.012, az=0, k=.004):
    """ลายหรือแผ่นที่แนบไปกับผิวโค้งของผ้า outer · shape = ฟังก์ชันของ (u, y)"""
    return cut(shell(outer, inner, out, k), lambda p: shape(turned(p, az), p[:, 1]), k=k)

# ---------- ของชิ้นเล็ก ----------
def dots(pts, r, flat=1.): return union(*[ball(p, (r, r, r * flat)) for p in pts])
def dashes(pts, r=.0036, on=.013, off=.011):
    """ตะเข็บ: เส้นประตามแนวจุด"""
    pts = np.asarray(pts, float); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]; at = lambda q: np.array([np.interp(q, s, pts[:, i]) for i in range(3)])
    n = max(1, int((s[-1] + off) / (on + off))); step = (s[-1] + off) / n
    return union(*[_near(cone(at(i * step), at(i * step + on), r, r), [at(i * step), at(i * step + on)], r, .05) for i in range(n)])
def place(f, at, x, y): return moved(f, H.frame(np.asarray(at, float), x, y))
def buckle(w=.026, h=.022, r=.0062, pin=True):
    """หัวเข็มขัดแบบกรอบมีเข็ม · x กว้าง y สูง z ออกจากตัว"""
    f = tube([(-w, -h, 0), (w, -h, 0), (w, h, 0), (-w, h, 0)], r, closed=True)
    return union(f, cone((-w, 0, .003), (w * 1.02, 0, .005), r * .72, r * .6)) if pin else f
def pouch(w=.034, h=.036, d=.022):
    """กระเป๋าเข็มขัดท้องป่อง กับฝาปิด คืน (ตัว, ฝา, กระดุม)"""
    body = union(box((0, -.004, 0), (w, h, d), .016), ball((0, -h * .35, d * .3), (w * 1.02, h * .72, d * 1.05)), k=.02)
    lid = cut(shell(body, -.004, .0085), lambda p: (h * .05 + .016 * np.abs(p[:, 0]) / w) - p[:, 1], k=.006)
    return body, lid, ball((0, h * .02, d * 1.25), (.0085, .0085, .006))
def links(pts, r=.0150, thick=.0046, gap=.021):
    """โซ่เป็นห่วงสลับแบน/ตั้งตามแนวจุด"""
    pts = np.asarray(pts, float); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]; at = lambda q: np.array([np.interp(q, s, pts[:, i]) for i in range(3)]); fs = []
    for i in range(max(2, int(s[-1] / gap) + 1)):
        q = min(i * gap, s[-1]); c = at(q); t = at(min(q + .01, s[-1])) - at(max(q - .01, 0)); t /= np.linalg.norm(t); n = np.cross(t, UP if abs(t[1]) < .9 else Z); n /= np.linalg.norm(n); e = n if i % 2 else np.cross(t, n)
        a = np.linspace(0, 2 * np.pi, 11)[:-1]; fs.append(tube([c + t * np.cos(x) * r * 1.12 + e * np.sin(x) * r * .72 for x in a], thick, closed=True))
    return union(*fs)
def tufts(rows, k=.016):
    """ขนเป็นกระจุก: rows = [(โคน, ปลาย, รัศมีโคน), ...]"""
    return union(*[_near(cone(a, b, r, r * .22), [a, b], r) for a, b, r in rows], k=k)
def furry(outer, lo, hi, out=.022, n=13, inner=-.012, jag=.020, seed=0.):
    """แถบขนรอบชายผ้าหรือรอบขา ปลายล่างเป็นแฉกนุ่ม · outer = ผิวที่ขนเกาะ"""
    def swirl(p):
        a = np.arctan2(p[:, 0], p[:, 2]); return a * n + seed + 14 * (hi - p[:, 1])
    lump = lambda p: out * (.62 + .38 * np.abs(np.cos(swirl(p) * .5)) + .18 * np.cos(swirl(p) * 1.5 + 60 * p[:, 1]))
    return cut(shell(outer, inner, lump), below(hi), lambda p: (lo + jag * (1 - np.abs(np.cos(swirl(p) * .5)))) - p[:, 1], k=.012)

def bends(v, sex):
    """จุดใกล้ศอก เข่า และข้อเท้า: พับแล้วผิวที่จมอยู่จะโผล่ออกมา จึงห้ามทิ้ง"""
    al = (np.abs(v * [1, 1, 1]) * [1, 0, 0] + v * [0, 1, 1] - SHOULDER) @ D; return ((np.abs(al - UPPER) < .055) & (np.abs(v[:, 0]) > .24)) | (((np.abs(v[:, 1] - H.KNEE[1]) < .055) | (np.abs(v[:, 1] - H.ANKLE[1]) < .050)) & (np.abs(v[:, 0]) < .30))
def hollow(f, r=1.):
    """ตัดเศษผ้าที่ skirt() ทิ้งไว้กลางหว่างขา: ผิวกระโปรงกับผิวกันขาแตะกันตรงชาย เกิดแผ่นลอยที่ยืดตามขาทั้งสองข้างตอนก้าว"""
    def g(p): return np.maximum(f(p), np.where(p[:, 1] < .46, (1 - np.hypot(p[:, 0] / (.230 * r), p[:, 2] / (.174 * r))) * .15, -1.))
    if hasattr(f, 'thick'): g.thick = f.thick
    return keep(g, f)
def crotch_w(sex):
    """ผ้าเป้าที่เชื่อมสองขาตามสะโพกแทนต้นขา: ยกขาข้างเดียวแล้วเป้าไม่ถูกดึงพลิกกลับด้าน"""
    def skin(v):
        w = H.weights(v, sex); k = (np.exp(-(v[:, 0] / .040) ** 2) * ease(.335, .40, v[:, 1]) * ease(.60, .52, v[:, 1]))[:, None]; hips = np.zeros_like(w); hips[:, H.IDX['hips']] = 1; return w * (1 - k) + hips * k
    skin.__qualname__ = 'skin'; return skin
def seat(w, sex, slot):
    """ก้อนรองในสะโพกกับหัวขา: งอขาหรือมองใต้กระโปรงแล้วผ้ากางเกงพับกลับด้าน ก้อนนี้มาแทนที่จึงไม่เห็นเป็นรูมืด"""
    w.add(ball((0, .545, 0), (.158, .120, .112)), slot, 560, (-.18, .40, -.14), (.18, .68, .14), .0085, rigid='hips'); hip = H.HIP; w.put(ball(hip, .100 if sex == 'm' else .098), slot, 640, [hip], .115, True, h=.0085, rigid='hiphalf')
def joint(w, sex, slot, r=.0865):
    """ลูกกลมในหัวไหล่ หมุนครึ่งมุมของแขน: ยกแขนเกินหัวแล้วผ้าหลังไหล่พับกลับด้านใน ลูกนี้มาแทนที่จึงไม่เห็นเป็นรูมืด"""
    k = 1 if sex == 'm' else .87; c = at_arm(.016); w.put(ball(c, r * k), slot, 700, [c], r + .01, True, h=.0080, rigid='shoulderhalf')
# ---------- เกราะแขนขา ----------
def lame(sex, t0, t1, r, flare=.012, half_turn=105, inner=.020, off=0):
    """แผ่นเกราะซ้อนด้านนอกแขน (ข้างซ้าย) ปลายบานออกให้เห็นเป็นชั้น"""
    arm = H.arm(sex); along = lambda p: (p - SHOULDER) @ D; out = lambda p: r + flare * ease(t0, t1, along(p))
    def side(p):
        q = p - SHOULDER - along(p)[:, None] * D; a = np.degrees(np.arctan2(q @ Z, q @ BACKHAND)) - off; return (np.abs(a) - half_turn) * .0016
    f = cut(shell(arm, lambda p: out(p) - inner, out), lambda p: along(p) - t1 - .010 * np.cos(np.radians(np.minimum(180, np.abs(side(p) / .0016 + half_turn)))), lambda p: t0 - along(p), side, k=.007); f.outer = lambda p: arm(p) - out(p); return f
def lame_rim(sex, t1, r, half_turn=105, thick=.0074, off=0):
    a = np.linspace(-half_turn, half_turn, 15); return tube(arm_pt(sex, a + off, t1 + .010 * np.cos(np.radians(a)) - .004, r - .0005), thick)
def leg_strap(sex, y, r, w=.012, back=True):
    """สายรัดหลังขา (ข้างซ้าย) · back = เฉพาะครึ่งหลัง"""
    leg = H.leg(sex); planes = [below(y + w), above(y - w)] + ([lambda p: p[:, 2] - .012] if back else []); return cut(shell(leg, r - .020, r), *planes, k=.006)

# ---------- ผ้าคลุมที่ติดบ่าจริง ----------
def cloak(coat, *, bottom=.03, top=1.08, w0=.165, w1=.33, folds=26, split=0., thick=.0095, sweep=.0, neck=(.130, .105, .165), front=.045, x_max=.205, mantle=.018):
    """ผ้าคลุม: แผ่นหลังไหลเป็นเนื้อเดียวกับผ้าพาดบ่าที่แนบเสื้อ จึงไม่ลอยเป็นขอบตัดหลังคอ
    coat = ผิวนอกเสื้อ · split = ผ่ากลางชายเป็นสองแฉก · คืน (ผืนผ้า, ขลิบ)"""
    ys = np.linspace(.62, 1.10, 25); zs = np.array([ray(coat, (0, y, 0), np.array([[0, 0, -1.]]))[0, 2] for y in ys])  # หลังเสื้อจริง ผ้าจึงไม่จมและไม่ห่าง
    def frame(p):
        x, y = p[:, 0], p[:, 1]; t = np.clip((top - y) / (top - bottom), 0, 1); w = w0 + (w1 - w0) * t ** .8
        z = np.interp(y, ys, zs) * (1 - ease(.02, .30, t)) + (zs.min() - .012 - .085 * np.sqrt(t)) * ease(.02, .30, t) - .016
        z = z + x ** 2 * (1.9 * (1 - t) ** 2 + .35) + (.004 + .018 * t) * np.cos(x * folds) - sweep * t ** 3
        low = bottom + .030 * np.cos(x * 9) - .012 * np.cos(x * folds) - (split * (np.abs(x) / w1) if split else 0) + split * .5
        gapx = (split * .29 * ease(.45, 1, t) - np.abs(x) - .2 * (1 - ease(.30, .45, t))) if split else np.full(len(p), -1.)
        return z, np.maximum(np.maximum(np.abs(x) - w, low - y), gapx), y - top
    def sheet(shift, th, inset, z_side=0):
        def f(p):
            z, border, cap = frame(p); return smax2(smax2(np.abs(p[:, 2] - z - shift) * .84 - th, border + inset, .010), cap, .010)
        return f
    hole = ball((0, 1.215, .030), neck); edge_x = lambda y: w0 - .012 + (x_max - w0 + .012) * ease(1.02, 1.10, y)  # ชายผ้าพาดบ่าค่อย ๆ ผายจากขอบแผ่นหลัง ไม่เป็นบล็อก
    drape = cut(shell(coat, -.004, lambda p: mantle + .003 * np.cos(np.arctan2(p[:, 0], -p[:, 2] + .02) * 11)), lambda p: p[:, 2] - front, above(1.000), lambda p: np.abs(p[:, 0]) - edge_x(p[:, 1]), lambda p: -hole(p), k=.014)
    def trim(p):
        z, border, cap = frame(p); return smax2(smax2(np.abs(p[:, 2] - z) * .84 - thick - .0062, np.maximum(border - .006, -.018 - border), .007), p[:, 1] - top + .06, .007)
    f = union(sheet(0, thick, 0), drape, k=.034)
    f.at = lambda x, y, out=0.: np.array([x, y, frame(np.array([[x, y, 0.]]))[0][0] - thick - out])
    f.skin = lambda p: frame(p)[0]; f.thick = thick
    return f, trim
def lined(back_slot, front_slot, y=1.0):
    """สีซับในของผ้าคลุมผืนเดียว: ด้านที่หันเข้าตัวใช้อีกสี ไม่ต้องซ้อนผ้าสองแผ่นให้แย่งผิวกัน"""
    return lambda v, n: np.where((n[:, 2] > 0) & (v[:, 1] < y) & (v[:, 2] < -.10), front_slot, back_slot)
CLOAK_BOX = ((-.42, -.08, -.52), (.42, 1.24, .12))
def cloak_art(cape, shape, out=.009):
    """ตราบนหลังผ้าคลุม"""
    return lambda p: smax2(np.abs(p[:, 2] - cape.skin(p) + cape.thick) * .84 - out, shape(p[:, 0], p[:, 1]), .004)
def ring_collar(rows, thick=.010, cz=-.008):
    """คอเกราะตั้งรอบคอ: rows = (สูง กว้างครึ่ง ลึกครึ่ง)"""
    rows = sorted(rows); g = slices([(y, 0, cz, w, d) for y, w, d in [(rows[0][0] - .05, *rows[0][1:]), *rows, (rows[-1][0] + .05, *rows[-1][1:])]], 2.05)
    dip = lambda p: .016 * np.clip(p[:, 2] / .12, -1, 1)  # ด้านหน้าต่ำกว่าด้านหลัง ก้มหน้าแล้วคางไม่ชน
    return cut(lambda p: np.abs(g(p)) - thick, lambda p: p[:, 1] - rows[-1][0] + dip(p), lambda p: rows[0][0] - p[:, 1] - dip(p), k=.008)
