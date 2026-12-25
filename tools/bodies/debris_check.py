"""หาเศษเล็กที่ลอยห่างจากชิ้นอื่นในท่ายืน · python tools/bodies/debris_check.py [ชุด-เพศ ...] (ไม่ใส่ = ทุกไฟล์)
เศษแบบนี้เกิดจากขอบเขตของสูตรรูปทรงล้ำออกไปนอกตัว ตัวนับรูไม่เห็นเพราะไม่ใช่รู"""
import sys, glob, os, json, struct
import numpy as np
sys.stdout.reconfigure(encoding='utf8')
HOME = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/models/people'); SCALE = 1 / 12000
SMALL, GAP, REACH = .045, .015, .06  # ชิ้นกว้างไม่เกิน 4.5 ซม. และห่างผิวอื่นเกิน 1.5 ซม. = เศษลอย

def load(path):
    raw = open(path, 'rb').read(); size = struct.unpack('<I', raw[4:8])[0]; head = json.loads(raw[8:8 + size]); at = 8 + size
    rec = np.frombuffer(raw, np.uint8, head['verts'] * 20, at).reshape(-1, 20)
    return rec[:, :6].copy().view('<i2').astype(float) * SCALE, rec[:, 6], np.frombuffer(raw, '<u4' if head['wide'] else '<u2', head['index'], at + head['verts'] * 20).reshape(-1, 3).astype(int)

def islands(w, n):
    """เลขชิ้นของแต่ละจุด: ส่งเลขต่ำสุดต่อกันไปตามขอบสามเหลี่ยมจนนิ่ง"""
    label = np.arange(n)
    while True:
        low = label[w].min(1); new = label.copy(); np.minimum.at(new, w.ravel(), np.repeat(low, 3)); new = new[new]
        if (new == label).all(): return label
        label = new

def surface(v, t):
    """จุดบนผิว: มุม กลางขอบ และกลางหน้า เพราะแผ่นเรียบมีมุมห่างกัน วัดถึงมุมอย่างเดียวหมุดที่ติดแน่นจะดูเหมือนลอย"""
    a, b, c = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]
    return np.concatenate([a, b, c, (a + b) / 2, (b + c) / 2, (a + c) / 2, (a + b + c) / 3])

def nearest(a, b):
    """ระยะใกล้สุด ดูเฉพาะจุดในกรอบรอบชิ้น ไม่มีใครในกรอบเลย = ห่างอย่างน้อยเท่าขอบกรอบ"""
    near = b[((b > a.min(0) - REACH) & (b < a.max(0) + REACH)).all(1)]
    return min((float(np.sqrt(((near - q) ** 2).sum(1).min())) for q in a), default=REACH) if len(near) else REACH

def check(name):
    v, slot, t = load(os.path.join(HOME, name + '.bin')); skin = load(os.path.join(HOME, f'body-{name[-1]}.bin')); skin = surface(skin[0], skin[2])
    _, weld = np.unique(np.round(v, 4), axis=0, return_inverse=True); weld = weld.ravel(); w = weld[t]; part = islands(w, weld.max() + 1)[weld]
    lost = []; cloth = surface(v, t); owner = np.tile(part[t[:, 0]], 7)
    for p in np.unique(part[t[:, 0]]):
        own = part == p; q = v[own]
        if np.ptp(q, axis=0).max() > SMALL: continue
        gap = min(nearest(q, cloth[owner != p]), nearest(q, skin))
        if gap > GAP: lost.append((int(slot[own][0]), len(q), np.round(q.mean(0), 3).tolist(), round(float(gap), 3)))
    print(name, 'เศษลอย', len(lost), *lost[:6]); return len(lost)

names = sys.argv[1:] or sorted(os.path.basename(p)[:-4] for p in glob.glob(HOME + '/*-[mf].bin') if not os.path.basename(p).startswith('body'))
sys.exit(1 if sum(check(n) for n in names) else 0)
