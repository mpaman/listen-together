import { ARENA_HALF } from './arena-rules.js';
// ลานประลองไม่บังตัวผู้เล่น: กล้องอยู่ไกลกว่าขอบลาน พอก้มมุมต่ำ กำแพงฝั่งกล้องหรือเสาจะเต็มจอเป็นแผ่นมืด
// ไม่ดึงกล้องเข้ามาแทน เพราะจุดเกิดห่างกำแพงแค่ 2.5 m จะมองไม่เห็นคู่ต่อสู้ · พิกัดเป็นพิกัดในลาน (กลางลาน = 0,0)

export const WALL_SIDES = [['x', 1], ['x', -1], ['z', 1], ['z', -1]];
const WALL_CLEAR = 1.15; // ยอดกำแพงรวมหลอดไฟ + เผื่อ
const KEEP = 0.25; // ซ่อนแล้วต้องพ้นเกินนี้ถึงโชว์ใหม่ ไม่งั้นกะพริบตอนกล้องอยู่ตรงขอบพอดี
const BODY = 1; // เล็งกลางตัว
const PAD = 0.3; // เสาที่เฉียดตัวก็นับว่าบัง

// แนวมองจากกล้องไปที่เท้าผ่านกำแพงด้านนี้ต่ำกว่ายอดกำแพงไหม
export function wallBlocks([axis, sign], cam, foot, hidden = false, half = ARENA_HALF) {
  const wallAt = half + 0.25;
  const from = cam[axis] * sign;
  const to = foot[axis] * sign;
  if (from <= wallAt - (hidden ? KEEP : 0) || to >= from) return false;
  const t = Math.min(1, (from - wallAt) / (from - to));
  return cam.y + (foot.y - cam.y) * t < WALL_CLEAR + (hidden ? KEEP : 0);
}

// เสากั้นระหว่างกล้องกับตัวไหม (ตัดเส้นตรงกับกล่อง) · กล้องมุดอยู่ในเสาก็นับ
export function boxBlocks(box, cam, foot) {
  let near = 0;
  let far = 1;
  const spans = [
    [cam.x, foot.x, box.x - box.sx - PAD, box.x + box.sx + PAD],
    [cam.y, foot.y + BODY, 0, box.h + PAD],
    [cam.z, foot.z, box.z - box.sz - PAD, box.z + box.sz + PAD],
  ];
  for (const [a, b, lo, hi] of spans) {
    const d = b - a;
    if (Math.abs(d) < 1e-6) {
      if (a < lo || a > hi) return false;
      continue;
    }
    const t1 = (lo - a) / d;
    const t2 = (hi - a) / d;
    near = Math.max(near, Math.min(t1, t2));
    far = Math.min(far, Math.max(t1, t2));
    if (near > far) return false;
  }
  return true;
}
