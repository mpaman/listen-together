// ชดเชยหน่วงตอนคนจริงตี: คนกดเห็นคู่ช้ากว่าจริง ~0.2 วิ (เน็ต 2 ขา + ส่งตำแหน่งทุก 75 ms + ภาพคู่ลื่นตาม) แล้วยังต้องง้างก่อน
// วัดด้วย npm run sim:hit (คู่เดินเต็มความเร็ว หน่วง 40 ms): เดิมดาบโดน 33% มีดคู่ 21% ทั้งที่ในจอคนตีเล็งถูก → ตอนนี้ ~80%
// ค่าข้างล่างจูนจากตัวเลขนั้น อย่าเพิ่มจนเกิน ~85% (Man: "ต้องหลบได้")
// ยังต้องหลบได้: กลิ้ง กระโดด บล็อก ถอยพ้นระยะ ใช้ได้เหมือนเดิม · แค่เดินเฉียดๆ ตอนท่าจะเข้าไม่พออีกต่อไป
// pure ไม่แตะเวลาเครื่อง/socket · บอทไม่ใช้ (บอทเห็นตำแหน่งจริงอยู่แล้ว ใช้ = แม่นเกิน และค่าเล็งพลาดตามระดับจะไม่มีผล)

export const AIM = {
  cone: (55 * Math.PI) / 180, // ตอนท่าออก คู่ต้องอยู่ในมุมนี้จากทิศที่กด ถึงจะช่วยหันตาม
  turn: (15 * Math.PI) / 180, // หันตามได้มากสุด (ท่าประชิด/ลูกยิง)
  lead: 0.25, // ลูกยิง: ดักหน้าคู่กี่ส่วนของที่ควรดักเต็มๆ (เต็ม = ต้องเปลี่ยนทิศถึงจะหลบได้)
  rewind: 60, // ย้อนดูตำแหน่งคู่ได้กี่ ms (คู่ที่คนตีเห็นอยู่ตรงนั้นจริงในจอ)
  grace: 0.2, // เผื่อระยะ (m): ตำแหน่งคนตีเองก็ถึง server ช้า
};
const TRAIL_MS = 400;

// จำตำแหน่งย้อนหลังสั้นๆ ของทุกคน (เรียกทุก tick)
export function recordTrail(f, now) {
  f.trail ??= [];
  f.trail.push({ at: now, x: f.pose.x, z: f.pose.z });
  while (f.trail[0].at < now - TRAIL_MS) f.trail.shift();
}

// ตำแหน่งที่ยอมให้นับว่าโดน: ตอนนี้ + ย้อนหลังในช่วง rewind (ความสูงใช้ค่าปัจจุบันเสมอ กระโดดทันก็รอด)
export function seenPoses(f, now) {
  const past = (f.trail ?? []).filter((p) => p.at >= now - AIM.rewind && p.at < now);
  return [f.pose, ...past.map((p) => ({ ...f.pose, x: p.x, z: p.z }))];
}

// ความเร็วเดินล่าสุด (m/s) จากรอยตำแหน่ง ~200 ms · กระโดดข้ามที่ไกลเกิน (กระเด็น/วาร์ป) = ไม่นับ
export function velocityOf(f, now) {
  const from = (f.trail ?? []).find((p) => p.at >= now - 200);
  const sec = from ? (now - from.at) / 1000 : 0;
  if (sec < 0.08) return { vx: 0, vz: 0 };
  const vx = (f.pose.x - from.x) / sec;
  const vz = (f.pose.z - from.z) / sec;
  return Math.hypot(vx, vz) > 8 ? { vx: 0, vz: 0 } : { vx, vz };
}

const SHOT_FAR = 18; // ไกลเกินนี้ไม่ช่วยเล็ง (เท่าความกว้างลานปกติ) ลานใหญ่ยิงข้ามลานต้องเล็งเอง
const delta = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

// ทิศจริงตอนท่าออก: หันตามศัตรูที่ใกล้ทิศที่กดที่สุด (จำกัดมุม) · ลูกยิงดักหน้าให้ด้วย · ไม่มีใครในมุม = ทิศเดิม
export function assistAim(attacker, foes, ry, spec, now) {
  let best = AIM.cone;
  let turn = 0;
  for (const foe of foes) {
    const d = Math.hypot(foe.pose.x - attacker.pose.x, foe.pose.z - attacker.pose.z);
    if (d < 0.2 || d > (spec.type === 'shot' ? SHOT_FAR : spec.range + 1.5)) continue;
    const v = spec.type === 'shot' ? velocityOf(foe, now) : { vx: 0, vz: 0 };
    const t = spec.type === 'shot' ? (d / spec.speed) * AIM.lead : 0;
    const off = delta(ry, Math.atan2(foe.pose.x + v.vx * t - attacker.pose.x, foe.pose.z + v.vz * t - attacker.pose.z));
    if (Math.abs(off) >= best) continue;
    best = Math.abs(off);
    turn = off;
  }
  return ry + Math.max(-AIM.turn, Math.min(AIM.turn, turn));
}

// ค่าท่าที่เผื่อระยะให้คนจริงแล้ว
export const withGrace = (spec) => ({
  ...spec,
  ...(spec.range !== undefined && spec.type === 'melee' ? { range: spec.range + AIM.grace } : {}),
  ...(spec.radius !== undefined && spec.type === 'around' ? { radius: spec.radius + AIM.grace } : {}),
});
