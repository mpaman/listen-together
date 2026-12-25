"""เขียนชิ้นงานลงไฟล์ .bin ขนาดเล็กที่ public/people-pack.js อ่าน
หัวไฟล์ JSON + ข้อมูลจุดละ 20 ไบต์: ตำแหน่ง i16x3, สี u8, เงาซอก u8, ตั้งฉาก i8x3, แต้มแดง u8, กระดูก u8x4, น้ำหนัก u8x4"""
import hashlib, json, os, struct
import numpy as np
SCALE = 1 / 12000  # หน่วยของตำแหน่ง ละเอียดราว 0.08 มม.

def shade(solid, p, n):
    """เงาซอก: มองออกไปตามตั้งฉากแล้วยังติดเนื้อแค่ไหน"""
    k = np.zeros(len(p))
    for d, w in ((.02, .30), (.05, .34), (.10, .36)):
        k += w * np.clip(1 - solid(p + n * d) / d, 0, 1)
    return np.clip(1 - k * .85, 0, 1)

def top4(w):
    order = np.argsort(-w, 1)[:, :4]; v = np.take_along_axis(w, order, 1); v /= v.sum(1, keepdims=True)
    q = np.floor(v * 255 + .5).astype(int); q[:, 0] += 255 - q.sum(1)
    return order.astype(np.uint8), q.astype(np.uint8)

class Pack:
    def __init__(self, **meta): self.meta = meta; self.parts = []; self.verts = []; self.tris = []; self.count = 0
    def add(self, name, v, t, n, w, color=0, ao=None, warm=None, group=None):
        """group = เลขกลุ่มของแต่ละสามเหลี่ยม ใช้ซ่อนเป็นส่วน ๆ"""
        rec = np.zeros(len(v), dtype=[('p', '<i2', 3), ('c', 'u1'), ('ao', 'u1'), ('n', 'i1', 3), ('warm', 'u1'), ('j', 'u1', 4), ('w', 'u1', 4)])
        rec['p'] = np.clip(np.round(v / SCALE), -32767, 32767); rec['c'] = color
        rec['ao'] = 255 if ao is None else np.round(ao * 255); rec['warm'] = 0 if warm is None else np.round(np.clip(warm, 0, 1) * 255)
        rec['n'] = np.round(n * 127); rec['j'], rec['w'] = top4(w)
        group = np.zeros(len(t), int) if group is None else np.asarray(group)
        order = np.argsort(group, kind='stable'); t, group = t[order], group[order]; start = sum(len(x) for x in self.tris)
        ranges = []
        for g in np.unique(group):
            at = np.nonzero(group == g)[0]; ranges.append([int(g), int((start + at[0]) * 3), int(len(at) * 3)])
        self.parts.append(dict(name=name, ranges=ranges)); self.verts.append(rec); self.tris.append(t + self.count); self.count += len(v)
    def save(self, path):
        if 'cover' in self.meta:  # ผิวที่ซ่อนอ้างเลขสามเหลี่ยมของร่าง จึงจดลายนิ้วมือร่างไว้ ร่างเปลี่ยนเมื่อไหร่เทสต์จะเตือนให้ปั้นชุดใหม่
            body = os.path.join(os.path.dirname(path), 'body-' + os.path.basename(path)[:-4].rsplit('-', 1)[1] + '.bin')
            self.meta['body'] = hashlib.sha1(open(body, 'rb').read()).hexdigest()[:12]
        t = np.concatenate(self.tris).astype('<u2' if self.count < 65536 else '<u4')
        head = json.dumps(dict(self.meta, parts=self.parts, verts=self.count, index=int(t.size), wide=t.itemsize == 4), ensure_ascii=False, separators=(',', ':')).encode()
        head += b' ' * (-(len(head) + 8) % 4)
        with open(path, 'wb') as f:
            f.write(b'PPL1' + struct.pack('<I', len(head)) + head + np.concatenate(self.verts).tobytes() + t.tobytes())
        return self.count, t.size // 3

def read(path, part):
    """อ่านร่างที่สร้างไว้ คืนจุดและสามเหลี่ยมของชิ้นนั้นตามลำดับในไฟล์"""
    raw = open(path, 'rb').read(); size = struct.unpack('<I', raw[4:8])[0]; head = json.loads(raw[8:8 + size]); at = 8 + size
    v = np.frombuffer(raw, np.uint8, head['verts'] * 20, at).reshape(-1, 20)[:, :6].copy().view('<i2').astype(float) * SCALE
    t = np.frombuffer(raw, '<u4' if head['wide'] else '<u2', head['index'], at + head['verts'] * 20).reshape(-1, 3)
    r = next(p for p in head['parts'] if p['name'] == part)['ranges']
    return v, t, r[0][1] // 3, (r[-1][1] + r[-1][2]) // 3
