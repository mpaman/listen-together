// สุ่มตัวละครให้คนที่เพิ่งเข้าเว็บ · แยกจาก lounge-avatar.js เพื่อให้หน้าฟังเพลงไม่ต้องโหลด three.js ทั้งก้อน
// จำนวนตัวเลือกต้องตรงกับ LOOK_PARTS ใน lounge-avatar.js (เทสต์เทียบให้)
export const LOOK_COUNTS = { body: 11, skin: 6, hat: 8, face: 4, back: 9, outfit: 11, cls: 5 };

export const randomLook = () =>
  Object.fromEntries(Object.entries(LOOK_COUNTS).map(([key, n]) => [key, Math.floor(Math.random() * n)]));
