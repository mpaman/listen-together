"""แปลงสูตรเป็นผิวแบบเดียวกับ sdf.mesh แต่เกลี่ยสามเหลี่ยมให้ใกล้ด้านเท่าก่อนส่งออก
ผิวเรียบกว้าง (หัวค้อน ใบดาบ แผ่นเกราะ) ลดจำนวนแล้วได้สามเหลี่ยมเส้นด้ายที่พับทับกัน เห็นเป็นจุดดำหรือรอยขาด"""
import numpy as np
from sdf import A, _field, gradient

def _corner(v, t): return np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
def _pull(f, v, h, times=1):
    for _ in range(times): v = v - gradient(f, v) * np.clip(f(v), -h, h)[:, None]
    return v
def _mean(v, e):
    total, n = np.zeros_like(v), np.zeros(len(v))
    for i, j in ((0, 1), (1, 0)): np.add.at(total, e[:, i], v[e[:, j]]); np.add.at(n, e[:, i], 1)
    return total / np.maximum(n, 1)[:, None]

def mesh(f, lo, hi, h=.012, tris=3000, symmetric=True, name='m'):
    import bpy, bmesh, openvdb
    lo, hi = A(lo, float), A(hi, float)
    if symmetric: hi[0] = np.ceil(max(hi[0], -lo[0]) / h) * h + h / 2; lo[0] = -hi[0]
    g = openvdb.FloatGrid(float(h * 8)); g.copyFromArray(_field(f, lo, hi, h)); pts, quads = g.convertToQuads(isovalue=0.0)
    if not len(quads): raise ValueError('ไม่มีผิว: ' + name)
    me = bpy.data.meshes.new(name); me.from_pydata((lo + pts * h).tolist(), [], quads.tolist()); me.validate()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.objects.active = o
    if len(quads) * 2 > tris:
        m = o.modifiers.new('d', 'DECIMATE'); m.ratio = tris / (len(quads) * 2)
        if symmetric: m.use_symmetry = True; m.symmetry_axis = 'X'
        bpy.ops.object.modifier_apply(modifier='d')
    b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.triangulate(b, faces=b.faces[:])
    flat = [e for e in b.edges if len(e.link_faces) == 2 and e.calc_face_angle(9) < .30]  # สลับเส้นทแยงเฉพาะที่เรียบ สันคมคงเดิม
    bmesh.ops.beautify_fill(b, faces=b.faces[:], edges=flat, method='ANGLE'); bmesh.ops.triangulate(b, faces=b.faces[:]); b.to_mesh(o.data); b.free()
    s = o.modifiers.new('s', 'SMOOTH'); s.factor = .5; s.iterations = 3; bpy.ops.object.modifier_apply(modifier='s')
    me = o.data; me.calc_loop_triangles()
    v = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3).astype(float)
    t = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('vertices', t); t = t.reshape(-1, 3)
    bpy.data.objects.remove(o); bpy.data.meshes.remove(me)
    v = _pull(f, v, h, 3); e = np.unique(np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1), axis=0)
    for _ in range(4):  # เลื่อนจุดไปตามผิวให้ระยะห่างเท่ากัน ไม่ขยับออกจากผิว ทรงจึงไม่หด
        n = gradient(f, v); step = _mean(v, e) - v; flat = np.clip(np.linalg.norm(_mean(n, e), axis=1) * 8 - 7, 0, 1)[:, None]  # จุดบนสันอยู่กับที่ ขอบจึงไม่ถูกลากจนพับ
        v = v + (step - (step * n).sum(1)[:, None] * n) * .35 * flat; v = v - n * np.clip(f(v), -h, h)[:, None]
    v = _pull(f, v, h); nrm = gradient(f, v); turn = lambda: (_corner(v, t) * nrm[t].mean(1)).sum(1)
    if turn().sum() < 0: t = t[:, ::-1]
    for i in range(24):  # สามเหลี่ยมที่ยังพับ ดึงจุดเข้ากลางเพื่อนบ้านจนคลี่ออก
        bad = turn() < 0
        if not bad.any(): break
        fix = np.unique(t[bad]); v[fix] = v[fix] * .4 + _mean(v, e)[fix] * .6
        if i < 20: v[fix] = _pull(f, v[fix], h)
        nrm[fix] = gradient(f, v[fix])
    t = np.where((turn() < 0)[:, None], t[:, ::-1], t)
    return v, t, nrm
