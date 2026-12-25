"""ชุดเครื่องมือทำผมเป็นช่อ: กวาดหน้าตัดไปตามเส้นผมตรง ๆ แทนการรวมก้อน ปลายช่อจึงแหลมสะอาดและมีร่องเส้นผมจริง
มุมใช้แบบเดียวกับ on_skull: az 0 = หน้า 90 = ซ้ายของตัว 180 = ท้ายทอย · el องศาจากกลางหัว"""
import os
import numpy as np
import human as H
from human import SKULL
from sdf import ease, gradient, mesh, _len
from pack import Pack, read

HAIR, SHADE, MID, LIGHT, ACC, ACC2 = range(6); TINTED = (HAIR, SHADE, MID, LIGHT)
TONES = [['#5a3524', 'hair'], ['#4a2b1d', 'hair', 0, 'shade'], ['#542f20', 'hair', 0, 'mid'], ['#643c2a', 'hair', 0, 'light']]  # สามช่องหลังคิดจากสีผมที่ผู้เล่นเลือก
_head = H.head('m')

def aim(az, el):
    a, e = np.radians(az), np.radians(el)
    return np.stack([np.sin(a) * np.cos(e), np.sin(e), np.cos(a) * np.cos(e)], -1)
def skin(az, el, lift=0):
    """จุดบนผิวหัวหลายจุดพร้อมกัน ลอยออกมา lift"""
    d = np.atleast_2d(aim(np.asarray(az, float), np.asarray(el, float))); lo, hi = np.zeros(len(d)), np.full(len(d), .7)
    for _ in range(22):
        m = (lo + hi) / 2; inside = _head(SKULL + d * m[:, None]) < 0; lo, hi = np.where(inside, m, lo), np.where(inside, hi, m)
    return SKULL + d * (lo + lift)[:, None]
def from_whorl(at, bearing, d):
    """มุมที่ห่างจากขวัญผม d องศา ไปทาง bearing (0 = ลงท้ายทอย 90 = ซ้าย 180 = หน้าผาก)"""
    w = aim(*at); down = np.array([0, 0, -1.]) - w * -w[2]; down /= np.linalg.norm(down); left = np.cross(down, w); left *= np.sign(left[0]) or 1
    b, d = np.radians(bearing), np.radians(d); v = w * np.cos(d) + (down * np.cos(b) + left * np.sin(b)) * np.sin(d)
    return np.degrees(np.arctan2(v[0], v[2])) % 360, np.degrees(np.arcsin(np.clip(v[1], -1, 1)))
def hang(az, y, r, z=-.012):
    """จุดที่ผมทิ้งตัวลงตรง ๆ ข้างหัว ห่างแกนกลาง r ที่ความสูง y จากกลางหัว"""
    a = np.radians(az); return SKULL + np.array([np.sin(a) * r, y, np.cos(a) * r * .97 + z])
def spline(p, n):
    """เส้นโค้งผ่านทุกจุดคุม แบ่งช่วงตามความยาวจริง ช่อจึงไม่กระจุก"""
    p = np.asarray(p, float); q = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]]); out = []
    for i in range(1, len(q) - 2):
        t = np.linspace(0, 1, 16, endpoint=False)[:, None]; a, b, c, d = q[i - 1:i + 3]
        out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3))
    f = np.vstack(out + [p[-1:]]); s = np.append(0, np.cumsum(_len(np.diff(f, axis=0)))); at = np.linspace(0, s[-1], n)
    return np.stack([np.interp(at, s, f[:, k]) for k in range(f.shape[1])], 1)

def carry(T, up):
    """พาทิศด้านบนไปตามเส้นโดยไม่พลิก เริ่มจากจุดที่ตั้งฉากกับ up ที่สุด · พลิกเมื่อไรผิวจะบิดกลับด้านเป็นรู"""
    up = np.asarray(up, float); N = up - (T @ up)[:, None] * T; i = int(np.argmax(_len(N))); out = np.zeros_like(T); out[i] = N[i] / _len(N[i])
    for k in [*range(i + 1, len(T)), *range(i - 1, -1, -1)]:
        n = out[k - 1 if k > i else k + 1]; n = n - (n @ T[k]) * T[k]; out[k] = n / _len(n)
    return out

# หน้าตัดด้านบนของช่อ: สันสลับร่อง = เส้นผมรวมเป็นพวง
STRAND = [0, .72, .50, .98, .66, 1, .46, .74, 0]; FINE = [0, .62, .44, .90, .62, 1, .70, .94, .50, .66, 0]; SLIM = [0, .74, .54, 1, .54, .74, 0]; SMOOTH = [0, .80, 1, .80, 0]; RIDGE = [0, .46, 1, .46, 0]

class Hair:
    def __init__(self, name, tones=(), base=None):
        self.name, self.tones = name, (base or TONES) + list(tones); self.v, self.t, self.n, self.c, self.w = [], [], [], [], []; self.count = 0; self.rng = np.random.default_rng(21)
    def put(self, v, t, slot, weigh=None, n=None):
        """เพิ่มผิวหนึ่งชิ้น slot เป็นเลขเดียวหรือรายจุด"""
        v = np.asarray(v, float); t = np.asarray(t, int)
        if n is None:
            f = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]); n = np.zeros_like(v)
            for k in range(3): np.add.at(n, t[:, k], f)
        n = n / np.maximum(_len(n)[:, None], 1e-12)
        w = np.zeros((len(v), len(H.BONES)))
        if weigh is None: w[:, H.IDX['head']] = 1
        else: w = weigh(v)
        self.v.append(v); self.t.append(t + self.count); self.n.append(n); self.c.append(np.broadcast_to(slot, len(v)).copy()); self.w.append(w); self.count += len(v)

    def lock(self, path, w, th=None, n=9, prof=STRAND, root=.55, peak=.45, sharp=1.7, slot=None, dark=1, glow=None, up=None, twist=0, bend=2.6, floor=.010, tip=0, weigh=None, wave=None):
        """หนึ่งช่อ · path = (az, el, ลอย) หรือจุดจริง np.array · w ครึ่งกว้าง · th หนา · root ความกว้างที่โคน · peak ช่วงที่กว้างสุดก่อนเรียว
        dark = กี่วงแรกใช้สีเงา · glow = (จาก, ถึง) ช่วงที่ใช้สีสว่าง · up = ทิศด้านบนของช่อเมื่อไม่ได้แนบหัว · tip = ปลายไม่แหลมสนิท (0..1)"""
        th = w * .50 if th is None else th; slot = [HAIR, MID][int(self.rng.random() < .3)] if slot is None else slot  # ช่อแต่ละช่อเข้มอ่อนไม่เท่ากัน จึงแยกออกเป็นเส้น
        free = [isinstance(p, np.ndarray) for p in path]
        pts = np.array([p if f else skin(p[0], p[1], p[2])[0] for p, f in zip(path, free)]); lift = [floor if f else p[2] for p, f in zip(path, free)]
        c = spline(np.column_stack([pts, lift]), n); c, want = c[:, :3], c[:, 3]
        if up is None:  # เส้นตัดคอร์ดทรงกลมจะจมหัว ดันกลับออกมาให้ลอยเท่าที่ตั้ง
            for _ in range(3): c = c + gradient(_head, c) * np.maximum(want - _head(c), 0)[:, None]
        s = np.linspace(0, 1, n)
        if wave: c = c + np.sin(s * wave[1] * 2 * np.pi + wave[2])[:, None] * (np.asarray(wave[0]) * (s ** .8)[:, None])
        T = np.gradient(c, axis=0); T /= _len(T)[:, None]
        N = gradient(_head, c) if up is None else carry(T, up)
        for _ in range(3): N[1:-1] = (N[:-2] + 2 * N[1:-1] + N[2:]) / 4  # ทิศตั้งฉากหัวกระโดดแถวท้ายทอยและหู ถ้าไม่เกลี่ยช่อจะบิดกลับด้าน
        N = N - (N * T).sum(1)[:, None] * T; N /= np.maximum(_len(N)[:, None], 1e-9)
        a = np.radians(twist) * s[:, None]; B = np.cross(T, N); N, B = N * np.cos(a) + B * np.sin(a), B * np.cos(a) - N * np.sin(a)
        grow = root + (1 - root) * ease(0, peak, s); fall = (1 - (1 - tip) * np.clip((s - peak) / (1 - peak), 0, 1) ** sharp)
        W, D = w * grow * fall, th * (grow if root < .3 else .55 + .45 * grow) * np.maximum(fall, 0) ** .8
        m = len(prof); u = np.linspace(-1, 1, m); prof = np.asarray(prof, float); soft = (prof[None] * .5 + .5 * np.sqrt(np.clip(1 - np.abs(u) ** 2.4, 0, 1))[None])
        k = ease(.55, 1, s)[:, None]; h = prof[None] * (1 - k) + soft * k  # ร่องตื้นลงที่ปลาย
        x = u[None] * W[:, None]; y = h * D[:, None] - x ** 2 * bend * .5
        top = c[:, None] + B[:, None] * x[..., None] + N[:, None] * y[..., None]; low = c - N * D[:, None] * .45
        ring = np.concatenate([top, low[:, None]], 1); r = m + 1; closed = tip == 0
        body = ring[:-1] if closed else ring; q = len(body); v = body.reshape(-1, 3); t = []
        for i in range(q - 1):
            for j in range(r):
                a0, a1, b0, b1 = i * r + j, i * r + (j + 1) % r, (i + 1) * r + j, (i + 1) * r + (j + 1) % r; t += [(a0, a1, b1), (a0, b1, b0)]
        end = c[-1] if closed else ring[-1].mean(0); v = np.vstack([v, end, ring[0].mean(0)]); e = len(v) - 2
        t += [((q - 1) * r + j, (q - 1) * r + (j + 1) % r, e) for j in range(r)] + [((j + 1) % r, j, e + 1) for j in range(r)]
        col = np.full((q, r), slot); col[:dark] = SHADE; col[:, m] = SHADE if slot in TINTED else slot
        if slot in TINTED:  # ร่องสีเข้มกว่าสัน เห็นเป็นเส้นผมแม้มองไกล
            pit = [j for j in range(1, m - 1) if prof[j] < min(prof[j - 1], prof[j + 1])]; col[np.ix_(np.arange(dark, max(dark, int(q * .8))), pit)] = SHADE
        if glow and slot in TINTED:
            on = (s[:q] >= glow[0]) & (s[:q] <= glow[1]); col[np.ix_(on, [j for j in range(1, m - 1) if prof[j] >= max(prof[j - 1], prof[j + 1])])] = LIGHT
        self.put(v, t, np.append(col.ravel(), [col[-1, 1], SHADE if slot in TINTED else slot]), weigh)

    def pair(self, path, *a, **k):
        """ช่อเดียวกันสองข้าง"""
        self.lock(path, *a, **k)
        flip = lambda p: p * [-1, 1, 1] if isinstance(p, np.ndarray) else (-p[0], *p[1:])
        if k.get('twist'): k = dict(k, twist=-k['twist'])
        if k.get('up') is not None: k = dict(k, up=np.asarray(k['up']) * [-1, 1, 1])
        if k.get('wave'): k = dict(k, wave=(np.asarray(k['wave'][0]) * [-1, 1, 1], *k['wave'][1:]))
        self.lock([flip(p) for p in path], *a, **k)

    def scalp(self, line, lift=.022, slot=SHADE, na=44, ne=9, puff=None):
        """หนังศีรษะใต้ช่อผม line = {az: el ไรผม} ขอบบางจมลงผิวพอดี ไม่มีขอบหนาเป็นหมวก"""
        keys = sorted(line); az = np.linspace(0, 360, na, endpoint=False); e0 = np.interp(np.abs((az + 180) % 360 - 180), keys, [line[k] for k in keys])
        t = np.linspace(0, 1, ne); el = 90 - (90 - e0)[:, None] * t[None]; A = np.repeat(az[:, None], ne, 1)
        up = lift * np.minimum(1, (1 - t) * 5) - .006 * (t == 1)
        L = np.broadcast_to(up, el.shape) + (puff(A, el) * np.minimum(1, (1 - t) * 4) if puff else 0); v = skin(A[:, 1:].ravel(), el[:, 1:].ravel(), L[:, 1:].ravel()); m = ne - 1
        idx = lambda i, j: (i % na) * m + j; f = [(len(v), idx(i, 0), idx(i + 1, 0)) for i in range(na)]
        for i in range(na):
            for j in range(m - 1): f += [(idx(i, j), idx(i, j + 1), idx(i + 1, j + 1)), (idx(i, j), idx(i + 1, j + 1), idx(i + 1, j))]
        self.put(np.vstack([v, skin(0, 90, lift + (float(np.max(puff(np.zeros(1), np.full(1, 90.)))) if puff else 0))]), f, slot)

    def tube(self, pts, r, slot, sides=6, closed=False, n=None, weigh=None, flat=1, up=(0, 1, 0)):
        """ท่อกลม ใช้กับยางรัด กิ๊บ ริบบิ้น และลอนม้วน · flat < 1 แบนตามแกน up"""
        c = np.asarray(pts, float) if n is None else spline(pts, n); n = len(c); r = np.broadcast_to(np.asarray(r, float), n) if np.ndim(r) == 0 else np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(r)), r)
        T = np.roll(c, -1, 0) - np.roll(c, 1, 0) if closed else np.gradient(c, axis=0); T /= _len(T)[:, None]
        N = carry(T, up); B = np.cross(T, N)
        a = np.linspace(0, 2 * np.pi, sides, endpoint=False); v = c[:, None] + (N[:, None] * np.cos(a)[None, :, None] * flat + B[:, None] * np.sin(a)[None, :, None]) * r[:, None, None]
        t = []
        for i in range(n if closed else n - 1):
            for j in range(sides):
                k = (i + 1) % n; q = (j + 1) % sides; t += [(i * sides + j, i * sides + q, k * sides + q), (i * sides + j, k * sides + q, k * sides + j)]
        v = v.reshape(-1, 3)
        if not closed:
            e = len(v); v = np.vstack([v, c[0] - T[0] * r[0] * .5, c[-1] + T[-1] * r[-1] * .5]); t += [((j + 1) % sides, j, e) for j in range(sides)] + [((n - 1) * sides + j, (n - 1) * sides + (j + 1) % sides, e + 1) for j in range(sides)]
        self.put(v, t, slot, weigh)

    def blob(self, c, r, slot, sides=10, rings=7, rot=None, weigh=None, dent=None):
        """ก้อนรี · dent(ทิศ) = คูณรัศมี ใช้ทำผิวฟูหรือกลีบ"""
        a = np.linspace(0, 2 * np.pi, sides, endpoint=False); b = np.linspace(0, np.pi, rings)[1:-1]
        d = np.array([(np.sin(q) * np.cos(p), np.cos(q), np.sin(q) * np.sin(p)) for q in b for p in a] + [(0, 1, 0), (0, -1, 0)]); k = 1 if dent is None else dent(d)[:, None]
        v = d * k * r; v = (v if rot is None else v @ np.asarray(rot).T) + c; m = len(b); t = []
        for i in range(m - 1):
            for j in range(sides): q = (j + 1) % sides; t += [(i * sides + j, i * sides + q, (i + 1) * sides + q), (i * sides + j, (i + 1) * sides + q, (i + 1) * sides + j)]
        t += [(m * sides, (j + 1) % sides, j) for j in range(sides)] + [(m * sides + 1, (m - 1) * sides + j, (m - 1) * sides + (j + 1) % sides) for j in range(sides)]
        self.put(v, t, slot, weigh)

    def strands(self, paths, w=.013, lift=.010, **k):
        """เส้นผมบาง ๆ ลอยเหนือช่อใหญ่ ทำให้ขอบเงาไม่เรียบเป็นก้อน"""
        for p in paths: self.lock([q if isinstance(q, np.ndarray) else (q[0], q[1], q[2] + lift) for q in p], w, w * .8, **{**dict(n=7, prof=RIDGE, root=.5, peak=.35, sharp=1.9, bend=0), **k})

    def solid(self, f, lo, hi, h, tris, slot, sym=True):
        """ชิ้นที่ปั้นด้วยสูตรระยะ เช่น ตัวหมวก"""
        v, t, n = mesh(f, lo, hi, h, tris, sym); self.put(v, t, slot, n=n)

    def save(self, folder, kind='hair'):
        """เงาซอกยิงรังสีจากผิวจริงของผมทั้งหัวกับหัวคน ช่อที่ซ้อนกันจึงแยกชั้นชัด"""
        from mathutils.bvhtree import BVHTree
        v, t, n = np.vstack(self.v), np.vstack(self.t), np.vstack(self.n); hv, ht, a, b = read(os.path.join(folder, 'body-m.bin'), 'body'); ht = ht[a:b]
        tree = BVHTree.FromPolygons(np.vstack([v, hv]).tolist(), np.vstack([t, ht + len(v)]).tolist())
        g = (1 + 5 ** .5) / 2; i = np.arange(26); z = 1 - (i + .5) / 26 * .94; ang = i * 2 * np.pi / g; R = np.sqrt(1 - z * z); base = np.stack([R * np.cos(ang), R * np.sin(ang), z], 1)
        side = np.where(np.abs(n[:, :1]) < .8, [[1., 0, 0]], [[0, 1., 0]]); X = np.cross(n, side); X /= _len(X)[:, None]; Y = np.cross(n, X); ao = np.ones(len(v)); FAR = .15
        for k in range(len(v)):
            o = (v[k] + n[k] * .004).tolist(); hit = 0
            for d in base:
                q = tree.ray_cast(o, (X[k] * d[0] + Y[k] * d[1] + n[k] * d[2]).tolist(), FAR)
                if q[3] is not None: hit += (1 - q[3] / FAR) * d[2]
            ao[k] = hit
        ao = np.clip(1 - ao / base[:, 2].sum() * 1.15, .12, 1)
        pk = Pack(kind=kind, name=self.name, tones=self.tones, hide=[]); pk.add(kind, v, t, n, np.vstack(self.w), np.concatenate(self.c), ao)
        return pk.save(os.path.join(folder, f'{kind}-{self.name}.bin'))
