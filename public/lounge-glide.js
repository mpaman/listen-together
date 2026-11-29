// ร่มร่อน: ตกจากที่สูงแล้วกด Space กลางอากาศ = กางร่ม ตกช้าลง ร่อนไปข้างหน้าได้ไกล
// ส่วนคำนวณล้วน (ไม่แตะ three.js) แยกไว้ให้ test ด้วย node ได้ · lounge.js เป็นคนเรียกทุกเฟรม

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
