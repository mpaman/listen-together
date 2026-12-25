// กล้องหมุนรอบตัว 360 องศาแบบไม่มุดพื้นและไม่ทะลุผนัง (pure ไม่แตะ THREE/DOM)
// ก้มมองลงได้เหมือนเดิม · พอลากต่ำกว่าระดับสายตา กล้องหยุดเหนือพื้นแล้วเงยหน้าขึ้นแทน จึงเห็นฟ้าโดยไม่เห็นใต้พื้น
export const PITCH_MAX = 1.4;
export const PITCH_LOW = -1.22; // เงยเกือบตั้งฉาก เหลือขอบล่างไว้กันภาพกลับหัว
export const PITCH_ARENA = 0.22; // ลานประลองต้องเห็นพื้นตลอด ไม่งั้นมองวงท่าไม่ออก
export const LOOK_UP_DIST = 4.6; // เงยสุดแล้วกล้องอยู่ห่างตัวเท่านี้ ตัวละครพ้นขอบล่างของจอพอดี
const BEHIND = 0.15; // ใกล้สุด = หลังหัวตัวละครพอดี
const STEPS = 28;
const SQUEEZE = 0.7;

export const clampPitch = (pitch, low = PITCH_LOW) => Math.min(PITCH_MAX, Math.max(low, pitch));

// ตำแหน่งกล้องเมื่อใช้แขนยาว boom (0..1) ของระยะเต็ม และจุดที่กล้องมอง
export function orbit({ x, y, z }, yaw, pitch, dist, boom = 1) {
  const sin = Math.sin(yaw), cos = Math.cos(yaw), up = Math.max(0, -pitch), down = Math.max(0, pitch);
  const reach = dist + (Math.min(dist, LOOK_UP_DIST) - dist) * Math.min(1, up / 0.7);
  const flat = Math.cos(down) * reach * boom;
  return {
    x: x + sin * flat, y: y + Math.sin(down) * reach * boom, z: z + cos * flat,
    // จุดมองสูงขึ้นตามมุมเงย คิดจากระยะราบจริง มุมจึงตรงกับที่ลากแม้แขนถูกร่นสั้น
    look: { x, y: y + Math.tan(up) * Math.max(flat, 0.4), z },
  };
}

// กล้องอยู่ตรงนี้ได้ไหม: สูงเท่าไรก็ออกนอกขอบตึกได้มากเท่านั้น (ต่ำแล้วออกไปจะเห็นแต่ผนังตึกด้านนอก)
export function clearAt(p, room) {
  // ต่ำกว่าขอบปูนต้องอยู่ฝั่งใน ไม่งั้นกล้องจมในเนื้อขอบแล้วเห็นเป็นแผ่นลอยพาดหน้าจอ
  const out = p.y < 1.7 ? -0.35 + Math.max(0, p.y - 1.15) * 0.82 : 0.1 + (p.y - 1.7) * 1.15;
  if (p.x < room.x0 - out || p.x > room.x1 + out || p.z < room.z0 - out || p.z > room.z1 + out) return false;
  return !room.walls.some((w) => p.y < w.y1 + 0.25 && Math.abs(p.x - w.x) < w.hx + 0.3 && Math.abs(p.z - w.z) < w.hz + 0.3);
}

// แขนกล้องยาวได้แค่ไหนก่อนชนผนังหรือหลุดขอบ (0..1)
// free(จุด) = กล้องอยู่ตรงนั้นได้ไหม แต่ละฉากบอกเอง
// ahead = จุดมองล้ำหน้าตัวละครไปเท่านี้ ช่วงนั้นไม่ต้องตรวจ (ยืนหันออกขอบตึก จุดมองอยู่นอกตึกได้)
export function boomLimit(focus, yaw, pitch, dist, free, ahead = 0) {
  if (!free) return 1;
  const full = orbit(focus, yaw, pitch, dist), flat = Math.hypot(full.x - focus.x, full.z - focus.z), least = Math.min(1, (ahead + BEHIND) / flat);
  let good = least, start = least;
  // ยืนชิดผนัง: จุดแรกอยู่ในระยะเผื่อของผนังเอง ขยับออกอีกนิดก่อนแล้วค่อยเริ่มวัด
  for (let k = least; k <= Math.min(1, least + SQUEEZE / flat); k += 0.05 / flat) if (free(orbit(focus, yaw, pitch, dist, k))) { good = start = k; break; }
  for (let i = 1; i <= STEPS; i += 1) {
    const next = start + (1 - start) * i / STEPS;
    if (!free(orbit(focus, yaw, pitch, dist, next))) {
      // ไล่หาจุดชนให้ละเอียดขึ้น ไม่งั้นหมุนช้า ๆ แล้วกล้องขยับเป็นขั้น
      let bad = next;
      for (let n = 0; n < 5; n += 1) {
        const mid = (good + bad) / 2;
        if (free(orbit(focus, yaw, pitch, dist, mid))) good = mid;
        else bad = mid;
      }
      return good;
    }
    good = next;
  }
  return 1;
}

// เข้าไว ออกช้า: ผนังมาบังต้องหลบทันที แต่พ้นแล้วค่อย ๆ ถอยออก ภาพจะไม่กระตุก
export function easeBoom(now, want, dt) {
  if (!dt) return Math.min(now, want);
  return now + (want - now) * (1 - Math.exp(-dt * (want < now ? 22 : 3.2)));
}
