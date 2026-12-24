"""รูปทรงแบบสูตรระยะทาง (SDF): ต่อก้อนให้ไหลเข้าหากัน ขยายเป็นเสื้อผ้า และตัดขอบให้มน แล้วแปลงเป็นผิวสามเหลี่ยม
ฟังก์ชันรูปทรงทุกตัวรับจุด (N,3) คืนระยะ (N,) ติดลบ = อยู่ข้างใน"""
import numpy as np

A = np.asarray
def _len(v): return np.sqrt((v * v).sum(-1))

def _near(f, pts, reach, pad=.10):
    """ข้ามจุดที่อยู่ไกล ใช้ระยะถึงกรอบแทน งานที่มีปอยหรือแท่งเยอะจึงเร็วขึ้นหลายเท่า"""
    pts = A(pts, float); lo, hi = pts.min(0) - reach, pts.max(0) + reach
    def g(p):
        d = _len(np.maximum(np.maximum(lo - p, p - hi), 0)); on = d < pad
        if on.all(): return f(p)
        out = d + 0.
        if on.any(): out[on] = f(p[on])
        return out
    return g

# ---------- ก้อน ----------
def ball(c, r):
    """ทรงรี r เป็นเลขเดียวหรือสามแกน"""
    c = A(c, float); r = np.broadcast_to(A(r, float), 3)
    def f(p):
        q = p - c; k0 = _len(q / r); k1 = _len(q / (r * r))
        return np.where(k1 < 1e-9, -r.min(), k0 * (k0 - 1) / np.maximum(k1, 1e-9))
    return _near(f, [c - r, c + r], 0, .20)  # หัวใช้รอยต่อกว้างถึง .18 ตัดแคบกว่านี้ผิวเป็นรอย

def cone(a, b, ra, rb):
    """แท่งปลายมนสองข้าง รัศมีต่างกันได้"""
    a, b = A(a, float), A(b, float); ab = b - a; L2 = ab @ ab
    def f(p):
        t = np.clip(((p - a) @ ab) / L2, 0, 1)
        return _len(p - a - t[:, None] * ab) - (ra + (rb - ra) * t)
    return f

def tube(points, radii, closed=False, flat=1.0, flat_axis=None):
    """แท่งต่อกันหลายช่วง ใช้กับแขน ขา ขอบผ้า เข็มขัด · radii เลขเดียวหรือรายจุด"""
    pts = A(points, float); rad = np.broadcast_to(A(radii, float), len(pts)).copy()
    if closed: pts = np.vstack([pts, pts[:1]]); rad = np.append(rad, rad[0])
    def f(p):
        best = np.full(len(p), 1e9)
        for a, b, ra, rb in zip(pts[:-1], pts[1:], rad[:-1], rad[1:]):
            ab = b - a; t = np.clip(((p - a) @ ab) / max(ab @ ab, 1e-12), 0, 1)
            q = p - a - t[:, None] * ab
            if flat_axis is not None: q = q + (q @ A(flat_axis, float))[:, None] * A(flat_axis, float) * (flat - 1)
            best = np.minimum(best, _len(q) - (ra + (rb - ra) * t))
        return best
    return _near(f, pts, rad.max()) if flat_axis is None else f

def box(c, half, r=.01, rot=None):
    c, half = A(c, float), A(half, float)
    def f(p):
        q = p - c
        if rot is not None: q = q @ rot
        q = np.abs(q) - half + r
        return _len(np.maximum(q, 0)) + np.minimum(q.max(-1), 0) - r
    return f

def slices(rows, power=2.4):
    """ลำตัวจากหน้าตัดหลายระดับ: (y, cx, cz, ครึ่งกว้าง, ครึ่งลึก) หน้าตัดกึ่งรี ไล่เส้นโค้งเรียบระหว่างระดับ"""
    rows = A(rows, float); ys = rows[:, 0]
    fine = np.linspace(ys[0], ys[-1], 200)
    m = np.gradient(rows[:, 1:], ys, axis=0)
    idx = np.clip(np.searchsorted(ys, fine) - 1, 0, len(ys) - 2)
    h = (ys[idx + 1] - ys[idx])[:, None]; t = ((fine - ys[idx])[:, None]) / h
    vals = ((2*t**3 - 3*t**2 + 1) * rows[idx, 1:] + (t**3 - 2*t**2 + t) * h * m[idx]
            + (-2*t**3 + 3*t**2) * rows[idx + 1, 1:] + (t**3 - t**2) * h * m[idx + 1])
    def f(p):
        y = np.clip(p[:, 1], ys[0], ys[-1])
        cx, cz, w, d = (np.interp(y, fine, vals[:, i]) for i in range(4))
        x, z = np.abs(p[:, 0] - cx) / w, np.abs(p[:, 2] - cz) / d
        k = (x**power + z**power) ** (1 / power)
        side = (k - 1) * np.minimum(w, d) * .92
        cap = np.abs(p[:, 1] - (ys[0] + ys[-1]) / 2) - (ys[-1] - ys[0]) / 2
        return smax2(side, cap, .03)
    return f

def half(n, at):
    """ครึ่งพื้นที่: ข้างในคือฝั่งตรงข้ามลูกศร n"""
    n = A(n, float); n = n / np.linalg.norm(n); d = n @ A(at, float)
    return lambda p: p @ n - d

# ---------- รวม ตัด ขยาย ----------
def smin2(a, b, k):
    if k <= 0: return np.minimum(a, b)
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * h * k / 6
def smax2(a, b, k): return -smin2(-a, -b, k)

def union(*fs, k=0):
    def f(p):
        d = fs[0](p)
        for g in fs[1:]: d = smin2(d, g(p), k)
        return d
    return f
def cut(f, *planes, k=.012):
    """เก็บเฉพาะส่วนที่อยู่ในทุก planes ขอบมนตาม k"""
    def g(p):
        d = f(p)
        for h in planes: d = smax2(d, h(p), k)
        return d
    return g
def minus(f, *holes, k=.012):
    return cut(f, *[(lambda p, h=h: -h(p)) for h in holes], k=k)
def grow(f, r): return (lambda p: f(p) - (r(p) if callable(r) else r))
INSET = .05
def cloth(base, r, *planes, holes=(), k=.012, deep=-.012, also=()):
    """ผ้าบนฐาน base ลอยจากผิว r · solid ใช้หาว่าผิวส่วนไหนถูกคลุมมิด โดยเว้นผิวใกล้ปากผ้าไว้ มองเข้าปลายแขนหรือขาแล้วต้องเจอผิว ไม่ใช่ช่องโล่ง
    outer = ผิวนอกของผ้าก่อนตัดปลาย ใช้ทำขอบที่นูนกว่าผ้าเสมอ · also = รอยผ่าที่ขอบต้องผ่าตาม (เช่น หว่างขา)"""
    inset = [(lambda p, h=h: h(p) + INSET) for h in planes]; wide = [(lambda p, h=h: h(p) - INSET) for h in holes]
    solid = cut(grow(base, r), *inset, *also, k=k)
    f = cut(shell(base, deep, r), *planes, *also, k=k)
    if holes: solid, f = minus(solid, *wide, k=k), minus(f, *holes, k=k)
    f.solid = solid; f.outer = cut(grow(base, r), *also, k=k); return f
def shell(f, inner, outer, k=.008):
    """เปลือกผ้าหนาจริง ขอบในและนอกมน"""
    return lambda p: smax2(f(p) - (outer(p) if callable(outer) else outer), (inner(p) if callable(inner) else inner) - f(p), k)
def mirror(f):
    """ปั้นข้างซ้าย (+x) ข้างเดียว ได้สองข้าง"""
    return lambda p: f(np.abs(p) * [1, 0, 0] + p * [0, 1, 1])
def moved(f, m):
    """ย้ายรูปทรงด้วยเมทริกซ์ 4x4 แบบแข็ง"""
    inv = np.linalg.inv(A(m, float))
    return lambda p: f(p @ inv[:3, :3].T + inv[:3, 3])

def ease(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

# ---------- แปลงเป็นผิว ----------
def gradient(f, p, e=.0015):
    d = np.eye(3) * e
    g = np.stack([f(p + d[i]) - f(p - d[i]) for i in range(3)], -1)
    return g / np.maximum(_len(g)[:, None], 1e-12)

def _field(f, lo, hi, h):
    """คิดค่าเฉพาะบล็อกที่ผิวผ่าน เร็วกว่าคิดทั้งกล่องราวสิบเท่า"""
    B = 8; n = np.ceil((hi - lo) / h / B).astype(int); shape = n * B
    out = np.empty(shape, np.float32)
    cells = np.stack(np.meshgrid(*[np.arange(k) for k in n], indexing='ij'), -1).reshape(-1, 3)
    mid = f(lo + (cells * B + (B - 1) / 2) * h)
    near = np.abs(mid) < h * B * 1.35
    grid = out.reshape(n[0], B, n[1], B, n[2], B).transpose(0, 2, 4, 1, 3, 5).copy()
    grid[...] = (np.sign(mid) * h * B).reshape(*n, 1, 1, 1)
    o = np.stack(np.meshgrid(*[np.arange(B)] * 3, indexing='ij'), -1).reshape(-1, 3)
    pick = cells[near]
    for i in range(0, len(pick), 400):
        c = pick[i:i + 400]
        v = f((lo + (c[:, None] * B + o[None]) * h).reshape(-1, 3)).reshape(-1, B, B, B)
        grid[c[:, 0], c[:, 1], c[:, 2]] = v
    return grid.transpose(0, 3, 1, 4, 2, 5).reshape(shape)

def mesh(f, lo, hi, h=.012, tris=3000, symmetric=True, name='m'):
    """คืน (จุด, สามเหลี่ยม, เส้นตั้งฉาก) ตั้งฉากมาจากสูตรจริง ผิวจึงเนียนแม้สามเหลี่ยมน้อย"""
    import bpy, openvdb
    lo, hi = A(lo, float), A(hi, float)
    if symmetric: hi[0] = np.ceil(max(hi[0], -lo[0]) / h) * h + h / 2; lo[0] = -hi[0]
    d = _field(f, lo, hi, h)
    g = openvdb.FloatGrid(float(h * 8)); g.copyFromArray(d)
    pts, quads = g.convertToQuads(isovalue=0.0)
    if not len(quads): raise ValueError('ไม่มีผิว: ' + name)
    me = bpy.data.meshes.new(name); me.from_pydata((lo + pts * h).tolist(), [], quads.tolist()); me.validate()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    n = len(quads) * 2
    if n > tris:
        m = o.modifiers.new('d', 'DECIMATE'); m.ratio = tris / n
        if symmetric: m.use_symmetry = True; m.symmetry_axis = 'X'
        bpy.ops.object.modifier_apply(modifier='d')
    s = o.modifiers.new('s', 'SMOOTH'); s.factor = .5; s.iterations = 3
    bpy.ops.object.modifier_apply(modifier='s')
    me = o.data; me.calc_loop_triangles()
    v = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3).astype(float)
    t = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('vertices', t); t = t.reshape(-1, 3)
    bpy.data.objects.remove(o); bpy.data.meshes.remove(me)
    for _ in range(4):  # ดึงจุดกลับลงผิวจริงหลังลดสามเหลี่ยม
        v -= gradient(f, v) * np.clip(f(v), -h, h)[:, None]
    nrm = gradient(f, v)
    turn = lambda: (np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]) * nrm[t].mean(1)).sum(1)
    if turn().sum() < 0: t = t[:, ::-1]
    for _ in range(12):  # สามเหลี่ยมที่พลิกกลับหลังลดจำนวนจะเห็นเป็นรอยขาด เกลี่ยจุดรอบ ๆ จนหันออกครบ
        bad = turn() < 0
        if not bad.any(): break
        fix = np.unique(t[bad]); total, n = np.zeros_like(v), np.zeros(len(v))
        for a, b in ((0, 1), (1, 2), (2, 0)):
            np.add.at(total, t[:, a], v[t[:, b]]); np.add.at(total, t[:, b], v[t[:, a]]); np.add.at(n, t[:, a], 1); np.add.at(n, t[:, b], 1)
        v[fix] = v[fix] * .4 + total[fix] / n[fix][:, None] * .6
        v[fix] -= gradient(f, v[fix]) * np.clip(f(v[fix]), -h, h)[:, None]; nrm[fix] = gradient(f, v[fix])
    t = np.where((turn() < 0)[:, None], t[:, ::-1], t)
    return v, t, nrm
