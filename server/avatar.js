import { equippedWing } from '../public/wing-options.js';
import { FACE_PARTS, WARDROBE_COLOR_KEYS, GEAR_COLOR_STEPS, GEAR_SLOTS, gearCount } from '../public/gear-slots.js';
import { DEFAULT_MAP, SEATS } from '../public/lounge-maps.js';
import { HALF_X, HALF_Z, PLAZA } from '../public/lounge-terrain.js';
import { roofSpawn } from '../public/roof-land.js';
// ตัวละครในห้อง 3D: server ไม่คำนวณฟิสิกส์ — แต่ละเครื่องคุมตัวเอง แล้วส่งท่าทาง/ตำแหน่งมา
// หน้าที่ของไฟล์นี้ = กรองข้อมูลที่ client ส่งมาให้อยู่ในกรอบ (กันส่งค่าแปลกๆ ไปพังเครื่องคนอื่น)

// จำนวนตัวเลือกของแต่ละส่วน — ต้องตรงกับ public/lounge-avatar.js
// ตัวละครโมเดล 3D (public/lounge-model.js) ใช้: cls = คลาส (5 แบบ ตรงกับ CLASSES) · body = สีเสื้อ / outfit = สีผ้าคลุม (0 = สีเดิม, 1..10 = BODY_COLORS)
// hat = 0 ของประจำตัวละคร / 1..6 หมวกแบบเก่า / 7 ไม่ใส่ · back = ของบนหลังแบบเก่า (ปลอกดาบ ธนู ปีก ผ้าคลุม ...)
// skin / face ใช้แค่ตัวกล่องที่โชว์ระหว่างโหลด
export const LOOK_PARTS = { body: 11, skin: 6, hat: 8, face: 4, back: 9, outfit: 11, cls: 5 };
// ลานทั้งหมด (เวทีฟังเพลงอยู่ตรงกลาง) — ต้องตรงกับ HALF_X/HALF_Z ใน public/lounge-terrain.js
export const ROOM_HALF_X = HALF_X;
export const ROOM_HALF_Z = HALF_Z;
export const SEAT_COUNT = SEATS.length;
// สูงสุดที่ลอยได้ = FLY.ceiling ใน public/lounge-glide.js เผื่อไว้นิดหน่อย (ยอดเขาสูงราว 12 m)
export const MAX_Y = 24;
export const MIN_Y = -6; // ดำน้ำถึงก้นอ่าวได้ (ลึกสุดราว -5.1)
export const SWIMS = ['surface', 'dive'];
export const GESTURES = ['jump', 'punch', 'wave', 'dance', 'laugh', 'love', 'party', 'cry', 'clap', 'angry', 'hit'];

const isIndex = (v, n) => Number.isInteger(v) && v >= 0 && v < n;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export function randomLook(rand = Math.random) {
  return Object.fromEntries(Object.entries(LOOK_PARTS).map(([key, n]) => [key, Math.floor(rand() * n)]));
}

// ค่าที่ไม่ถูกต้อง → สุ่มให้แทน (ตัวละครต้องมีหน้าตาเสมอ)
export function cleanLook(raw, rand = Math.random) {
  const fallback = randomLook(rand);
  if (!raw || typeof raw !== 'object') return fallback;
  const result = Object.fromEntries(Object.keys(LOOK_PARTS).map((key) => [key, isIndex(raw[key], LOOK_PARTS[key]) ? raw[key] : fallback[key]]));
  for (const slot of GEAR_SLOTS) {
    if (raw[slot] && isIndex(raw[slot], gearCount(slot))) result[slot] = raw[slot];
  }
  for (const [key, count] of Object.entries(FACE_PARTS)) {
    if (raw[key] && isIndex(raw[key], count)) result[key] = raw[key];
  }
  for (const key of WARDROBE_COLOR_KEYS) {
    if (raw[key] && isIndex(raw[key], GEAR_COLOR_STEPS)) result[key] = raw[key];
  }
  if (equippedWing(raw)) result.wing = raw.wing;
  return result;
}

// ตำแหน่ง: บีบให้อยู่ในห้อง · ry = ทิศที่หันหน้า (เรเดียน) · sit = เลขที่นั่ง หรือ null
export function cleanPose(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const { x, z, ry } = raw;
  if (![x, z, ry].every(Number.isFinite)) return null;
  const round = (v) => Math.round(v * 100) / 100;
  return {
    x: round(clamp(x, -ROOM_HALF_X, ROOM_HALF_X)),
    // y = ความสูงเท้า (ยืนบนภูเขา/กำลังกระโดด) · client รุ่นเก่าไม่ส่งมา → 0 (ยืนพื้น)
    y: Number.isFinite(raw.y) ? round(clamp(raw.y, MIN_Y, MAX_Y)) : 0,
    z: round(clamp(z, -ROOM_HALF_Z, ROOM_HALF_Z)),
    ry: round(((ry % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)),
    sit: isIndex(raw.sit, SEAT_COUNT) ? raw.sit : null,
    // ท่าค้าง (นั่งพื้น/นอน/ไหว้) · ค้างจนกดใหม่หรือเดิน
    rest: RESTS.includes(raw.rest) ? raw.rest : null,
    // กางร่มร่อนอยู่ (ตกจากที่สูงแล้วกด Space กลางอากาศ) · แค่ให้คนอื่นเห็นร่ม ฟิสิกส์คิดที่เครื่องเจ้าของ
    glide: raw.glide === true,
    // กำลังบิน (แชมป์/อยู่คนเดียว) · ให้คนอื่นเห็นปีกกระพือ + ประกาย
    fly: raw.fly === true,
    // กำลังตกปลา (ถือคันเบ็ด) · คนอื่นเห็นคัน/สาย/ทุ่น ส่วนปลากินเบ็ดคิดที่เครื่องเจ้าของ
    fish: raw.fish === true,
    // ว่ายน้ำ: ลอยผิวน้ำหรือดำอยู่ · คนอื่นใช้เลือกท่า วงน้ำ และฟอง
    swim: SWIMS.includes(raw.swim) ? raw.swim : null,
  };
}

export const RESTS = ['sit', 'lie', 'hello', 'sneak']; // sneak = ย่อง (เดินขณะนั่งพื้น)

export const cleanGesture = (raw) => (GESTURES.includes(raw) ? raw : null);

// จุดเกิด: กระจายรอบกลางห้อง ไม่ให้ทุกคนทับกันที่จุดเดียว
export function spawnPose(rand = Math.random, map = DEFAULT_MAP) {
  if (map === 'roof') return cleanPose(roofSpawn(rand));
  const angle = rand() * 2 * Math.PI;
  const r = 1 + rand() * 1.5;
  return cleanPose({ x: PLAZA.x + Math.cos(angle) * r, z: PLAZA.z + Math.sin(angle) * r * 0.6, ry: Math.PI });
}

// จำกัดความถี่แบบหน้าต่างเลื่อนตายตัว 1 วินาที (ตำแหน่งส่งถี่ได้กว่า action ปกติ)
export function createPerSecondLimiter(max) {
  let windowStart = 0;
  let count = 0;
  return (now) => {
    if (now - windowStart >= 1000) {
      windowStart = now;
      count = 0;
    }
    count += 1;
    return count <= max;
  };
}
