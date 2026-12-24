// กฎชื่อห้อง — ต้องตรงกับ normalizeRoomId ใน server/validate.js (server ตรวจซ้ำอีกชั้นเสมอ)
const ROOM_ID_RE = /^[\p{L}\p{M}\p{N}-]{2,32}$/u;
// ชื่อสุ่ม = ใคร + ทำอะไร จับคู่กันได้หลายร้อยแบบ · รวมแล้วต้องไม่เกิน 32 ตัวอักษร (เทสต์ไล่ทุกคู่)
export const WHO = [
  'แมวส้ม', 'เป็ดง่วง', 'คุณป้าข้างบ้าน', 'หมูเด้ง', 'ยามกะดึก', 'ไก่ทอดชิ้นสุดท้าย', 'แก๊งหนี้ท่วม', 'คนโสด', 'นักร้องห้องน้ำ',
  'กระเพราไม่ใส่ถั่ว', 'วิญญาณพนักงาน', 'ตัวตึงซอยสาม', 'ปลาทูคอหัก', 'พี่วินใจดี', 'หมาแถวเซเว่น', 'สลอธรีบมาก', 'คนลืมกินข้าว', 'เจ้าหนี้',
];
export const DOES = [
  'ร้องเพี้ยน', 'ไม่ยอมนอน', 'แย่งไมค์', 'เต้นไม่หยุด', 'หนีประชุม', 'อกหักรอบ7', 'กินฟรี', 'บุกคอนเสิร์ต', 'ขอเพลงเศร้า',
  'หลงจังหวะ', 'ตื่นบ่ายสอง', 'เปิดเบสแรง', 'ลืมเนื้อท่อนฮุก', 'ขอนอนต่อ', 'ไม่คืนเงิน', 'กู้โลก',
];

export function normalizeRoomId(value) {
  return String(value ?? '')
    .normalize('NFC')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^\p{L}\p{M}\p{N}-]/gu, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 32);
}

export const isRoomId = (value) => ROOM_ID_RE.test(value);

const any = (items) => items[Math.floor(Math.random() * items.length)];
export const suggestRoomName = () => `${any(WHO)}${any(DOES)}`;
