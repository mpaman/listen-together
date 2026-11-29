// ปีกร่อน/บิน: ตกจากที่สูงแล้วกด Space กลางอากาศ = กางปีก ตกช้าลง ร่อนไปข้างหน้าได้ไกล
// ร่อนได้ต้องเก็บปีกจากพื้นลานก่อน (Man 11-29) · แชมป์บนแท่น / อยู่คนเดียวในห้อง = บินได้เลย (ขึ้น-ลง-ลอยค้างได้)
// ส่วนคำนวณล้วน (ไม่แตะ three.js) แยกไว้ให้ test ด้วย node ได้ · server ก็ใช้ WING_KINDS จากที่นี่ (รายชื่อเดียว ไม่หลุดกัน)

// ปีกที่เกิดบนพื้นลาน 3 แบบ · ชื่อไทยโชว์ตอนเก็บได้
export const WING_KINDS = ['wing-feather', 'wing-dragon', 'wing-crystal'];
export const WING_NAMES = { 'wing-feather': 'ปีกอินทรี', 'wing-dragon': 'ปีกมังกร', 'wing-crystal': 'ปีกคริสตัล' };
export const isWing = (kind) => WING_KINDS.includes(kind);

export const GLIDE = {
  minHeight: 1.2, // สูงจากพื้นใต้เท้าอย่างน้อยเท่านี้ถึงกางได้ (กระโดดธรรมดาสูง ~1.3 ม. → กางตอนยอดพอดีได้ แต่ไม่กางติดพื้น)
  maxRiseVy: 3, // ยังพุ่งขึ้นแรงกว่านี้ = เพิ่งกระโดด ยังไม่ให้กาง (กดรัวแล้วร่มกางทันทีดูไม่เป็นธรรมชาติ)
  fallSpeed: 1.6, // m/s ตกได้เร็วสุดตอนกางร่ม (ตกปกติจากภูเขาเร็วถึง ~10 m/s)
  brake: 6, // ร่มกางแล้วความเร็วตกค่อยๆ ลดเข้าหา fallSpeed (ไม่หยุดกึกกลางอากาศ)
  speedMul: 1.6, // ร่อนเร็วกว่าเดินบนพื้น
  drift: 2.2, // ไม่กดปุ่มเดิน = ร่มยังพาลอยไปข้างหน้าเรื่อยๆ (ร่มจริงหยุดนิ่งกลางอากาศไม่ได้)
};

// กางได้ไหม: ต้องลอยสูงพอ และไม่ได้กำลังพุ่งขึ้นแรงๆ
export function canOpenGlide(heightAboveGround, vy) {
  return heightAboveGround >= GLIDE.minHeight && vy <= GLIDE.maxRiseVy;
}

// ความเร็วแนวดิ่งเฟรมถัดไปตอนกางร่ม (แทนการหักแรงโน้มถ่วงปกติ)
// ขาขึ้น/ยังตกช้ากว่าเพดาน = แรงโน้มถ่วงปกติ · เลยเพดานแล้ว = ร่มรับแรงโน้มถ่วงไว้ทั้งหมด แล้วเบรกเข้าหา fallSpeed
// (ถ้าบวกแรงโน้มถ่วงก่อนแล้วค่อยเบรก ความเร็วจะไปนิ่งที่ ~5 m/s เพราะแรงโน้มถ่วงต่อเฟรมชนะแรงเบรก — test จับได้ 11-29)
export function glideVy(vy, dt, gravity) {
  const free = vy - gravity * dt;
  if (free >= -GLIDE.fallSpeed) return free;
  if (vy > -GLIDE.fallSpeed) return -GLIDE.fallSpeed;
  return vy + (-GLIDE.fallSpeed - vy) * (1 - Math.exp(-dt * GLIDE.brake));
}

// ทิศ/ความเร็วที่อยากไปตอนร่อน: กดเดิน = ไปทางนั้นเร็วขึ้น · ไม่กด = ลอยไปทางที่หันหน้า
export function glideMove({ dx, dz, want }, ry) {
  if (Math.hypot(dx, dz) > 0) return { dx, dz, want: want * GLIDE.speedMul };
  return { dx: Math.sin(ry), dz: Math.cos(ry), want: GLIDE.drift };
}

// ---------- บิน (แชมป์ / อยู่คนเดียว) ----------
export const FLY = {
  rise: 5, // m/s กด Space ค้าง
  sink: 4.5, // m/s กด Shift ค้าง
  ease: 5, // ความเร็วแนวดิ่งเข้าหาเป้าแบบนุ่ม (ปล่อยปุ่ม = ค่อยๆ ลอยนิ่ง ไม่หยุดกึก)
  speedMul: 1.9, // บินเร็วกว่าเดิน
  ceiling: 12, // สูงสุดที่บินได้ (เท้า) — ต้องไม่เกิน MAX_Y ใน server/avatar.js
};

// บินได้ไหม: อยู่คนเดียวในห้อง (ไม่มีใครให้แข่ง) หรือเป็นแชมป์ของห้อง (ชนะคนจริงติดกันมากสุด)
export function canFly({ alone, name, champion }) {
  return alone || (Boolean(champion?.name) && champion.name === name);
}

// ร่อนได้ไหม: ถือปีกอยู่ หรือบินได้อยู่แล้ว (แชมป์ไม่ต้องเก็บปีก)
export const canGlide = ({ held, flyer }) => flyer || isWing(held);

// ความเร็วแนวดิ่งเฟรมถัดไปตอนบิน · ขึ้นติดเพดาน = หยุดขึ้น
// idle = ความเร็วตอนไม่กดอะไร (คีย์บอร์ด 0 = ลอยค้าง · จอสัมผัสกดค้างไม่ได้ → ค่อยๆ ลงเองให้กลับถึงพื้นได้)
export function flyVy(vy, dt, { up, down, y, idle = 0 }) {
  let target = idle;
  if (up && !down) target = y >= FLY.ceiling ? 0 : FLY.rise;
  else if (down && !up) target = -FLY.sink;
  return vy + (target - vy) * (1 - Math.exp(-dt * FLY.ease));
}
