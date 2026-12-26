// ทิศและจุดที่กำลังเล็งตอนกดปุ่มค้าง (สกิลและท่าชาร์จ) · pure ไม่แตะ DOM หรือฉาก
// เริ่มที่ "ล็อก" เสมอ: ตามคู่ให้เอง · ขยับเมาส์จริงจังแล้วค่อยเป็น "เล็งเอง"
// เมาส์หันกล้องเสมอ (Man เลือก 2026-12-26) ทิศเล็ง = ทิศที่กล้องมอง · เลื่อนขึ้น = ไกล เลื่อนลง = ใกล้
export const angleGap = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
// หมุนเข้าหาทิศใหม่แบบนุ่มแต่มีเพดานความเร็ว: ถ้าไม่จำกัด หันหลังอยู่แล้วตี ตัวจะกระโดด 67 องศาในเฟรมเดียว
// rate = ความไว (ต่อวินาที) · cap = หมุนเร็วสุด (rad ต่อวินาที)
export function turnToward(ry, to, dt, rate, cap) {
  const gap = angleGap(ry, to);
  const step = Math.min(Math.abs(gap) * (1 - Math.exp(-dt * rate)), cap * dt);
  return ry + Math.sign(gap) * step;
}
export const FACE_TURN = { rate: 28, cap: 17 }; // กลับหลังหันราว 0.2 วิ
const AIM_TURN = { rate: 26, cap: 20 };
const SLACK = 12; // ขยับเมาส์รวมน้อยกว่านี้ (พิกเซล) = มือสั่น ยังไม่หลุดล็อก
const METRE_PER_PX = 0.013;
const DIR_ONLY = 4; // ท่าที่เลือกได้แค่ทิศ: จุดเล็งสมมติห่างตัวเท่านี้ ความไวจึงคงที่
const NEAREST = 0.8;

export function createSteer() {
  let shown = null; // ทิศและระยะที่วาดอยู่ (นุ่มกว่าค่าจริง)
  let own = null; // { ry, d } เล็งเอง · null = ล็อก
  let drift = 0;
  let reach = 0; // ท่าที่เลือกจุดลงได้ = ไกลสุดเท่าไหร่ · 0 = เลือกได้แค่ทิศ
  let start = null;
  const clampD = (d) => (reach ? Math.min(reach, Math.max(NEAREST, d)) : DIR_ONLY);
  const set = (x, z) => { own = { ry: Math.atan2(x, z), d: clampD(Math.hypot(x, z)) }; };
  return {
    begin(maxReach = 0) {
      shown = own = start = null;
      drift = 0;
      reach = maxReach;
    },
    // กลับไปล็อก
    auto() {
      own = start = null;
      drift = 0;
    },
    // เมาส์ขยับ (พิกเซล) · camYaw = กล้องหันไปทางไหนหลังหมุนแล้ว
    push(dx, dy, camYaw, sens = 1) {
      drift += Math.abs(dx) + Math.abs(dy);
      if (!own && (drift < SLACK || !shown)) return;
      const from = own ?? { d: clampD(shown.d) };
      own = { ry: Math.atan2(-Math.sin(camYaw), -Math.cos(camYaw)), d: clampD(from.d - dy * METRE_PER_PX * sens) };
    },
    // ชี้ด้วยเคอร์เซอร์ (ไม่ได้ล็อกเมาส์) · dx dz = จุดบนพื้นเทียบกับตัวเรา · px py = ตำแหน่งบนจอ ไว้ดูว่าขยับจริงไหม
    point(dx, dz, px, py) {
      start ??= { px, py };
      if (!own && Math.hypot(px - start.px, py - start.py) < SLACK) return;
      if (Math.hypot(dx, dz) > 0.2) set(dx, dz);
    },
    // เดินเวลา: lock = { ry, d } ทิศไปหาคู่ · คืน { ry, d } ที่ใช้วาด
    tick(lock, dt) {
      const to = own ?? lock;
      if (!shown) shown = { ...to };
      else shown = { ry: turnToward(shown.ry, to.ry, dt, AIM_TURN.rate, AIM_TURN.cap), d: shown.d + (to.d - shown.d) * (1 - Math.exp(-dt * 22)) };
      return shown;
    },
    manual: () => Boolean(own),
    // ค่าที่ส่งไปตอนปล่อย: ใช้เป้าหมายจริง ไม่ใช่ภาพที่ยังหมุนตามไม่ทัน · own = เล็งเอง server ไม่เบนเข้าหาคู่ให้ · put = จุดลงห่างกี่เมตร (เฉพาะเล็งเอง)
    aim: (lock) => (own ? { ry: own.ry, own: true, ...(reach ? { put: Math.round(own.d * 100) / 100 } : {}) } : { ry: lock.ry }),
  };
}
