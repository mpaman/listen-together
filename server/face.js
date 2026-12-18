// รูปโปรไฟล์ของบัญชี: null = แจกตามชื่อ · "a:<สัตว์>:<สี>" = เลือกเอง · data:image/jpeg = รูปที่อัปโหลด
// จำนวนต้องตรงกับ ANIMALS และ AVATAR_BG ใน public/animal-avatar.js
const ANIMAL_COUNT = 12;
const COLOR_COUNT = 8;
export const MAX_PHOTO = 24_000; // ตัวอักษร base64 · หน้าเว็บย่อเหลือ 160px มาแล้ว ปกติไม่ถึงครึ่ง

// คืน undefined เมื่อรูปแบบผิด · รับเฉพาะ JPEG เพราะ SVG ฝังสคริปต์ได้ และรูปนี้ถูกส่งต่อให้คนอื่นในห้อง
export function cleanFace(raw) {
  if (raw === null) return null;
  if (typeof raw !== 'string' || raw.length > MAX_PHOTO) return undefined;
  const pick = /^a:(\d{1,2}):(\d)$/.exec(raw);
  if (pick) return Number(pick[1]) < ANIMAL_COUNT && Number(pick[2]) < COLOR_COUNT ? raw : undefined;
  return /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(raw) ? raw : undefined;
}
