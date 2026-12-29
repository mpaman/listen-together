// รายชื่อแมพของล็อบบี้ (pure) · แมพเป็นของห้อง ทุกคนเห็นแมพเดียวกัน เซิร์ฟเวอร์จึงใช้ไฟล์นี้ตรวจค่าด้วย
import { CHILL_SEATS, STAGE_SEATS } from './lounge-terrain.js';
import { ROOF_SEATS } from './roof-land.js';

export const MAPS = {
  roof: { name: 'ดาดฟ้า Times Square' },
  park: { name: 'ลานเดิม' },
};
export const DEFAULT_MAP = 'roof';
export const isMap = (id) => typeof id === 'string' && Object.hasOwn(MAPS, id);

// เลขที่นั่งต่อกันทุกแมพ เลขเดียวจึงบอกได้ทั้งแมพและที่ ไม่ต้องส่งแมพไปกับท่านั่ง
export const PARK_SEATS = [...STAGE_SEATS, ...CHILL_SEATS];
export const SEATS = [...PARK_SEATS.map((s) => ({ ...s, map: 'park' })), ...ROOF_SEATS.map((s) => ({ ...s, map: 'roof' }))];
