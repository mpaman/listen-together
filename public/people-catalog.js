// รายการแต่งตัวทั้งหมด ใช้ร่วมกันทั้งหน้าเว็บและ server (ห้าม import three ที่นี่)
import { equippedWing } from './wing-options.js';

export const SEXES = [{ id: 'm', name: 'ชาย' }, { id: 'f', name: 'หญิง' }];
export const FITS = [
  { id: 'hoodie', name: 'ฮู้ดดี้สตรีท', group: 'สตรีทและลำลอง' },
  { id: 'denim', name: 'แจ็กเก็ตยีนส์', group: 'สตรีทและลำลอง' },
  { id: 'flannel', name: 'เชิ้ตคลุมเสื้อยืด', group: 'สตรีทและลำลอง' },
  { id: 'jersey', name: 'นักบอล', group: 'กีฬา' },
  { id: 'track', name: 'ชุดวอร์ม', group: 'กีฬา' },
  { id: 'hoops', name: 'บาสเกตบอล', group: 'กีฬา' },
  { id: 'suit', name: 'สูทสามชิ้น', group: 'สูทและปาร์ตี้' },
  { id: 'gown', name: 'เดรสราตรี', group: 'สูทและปาร์ตี้' },
  { id: 'glam', name: 'ปาร์ตี้ค็อกเทล', group: 'สูทและปาร์ตี้' },
  { id: 'santa', name: 'คริสต์มาส', group: 'เทศกาลและชุดนอน' },
  { id: 'songkran', name: 'สงกรานต์', group: 'เทศกาลและชุดนอน' },
  { id: 'pajama', name: 'ชุดนอนลายดาว', group: 'เทศกาลและชุดนอน' },
];
// ชุดที่ชายถึงข้อเท้า ตัวละครก้าวเตี้ยลงไม่ให้ขาเตะทะลุผ้า · staff = เสื้อคลุมจอมเวทในลานประลอง
export const LONG_FITS = ['gown', 'staff'];
export const HAIRS = [
  { id: 'short', name: 'สั้นปัดข้าง' }, { id: 'spiky', name: 'ตั้งแหลม' }, { id: 'curly', name: 'หยิก' }, { id: 'middle', name: 'แสกกลาง' },
  { id: 'bob', name: 'บ๊อบหน้าม้า' }, { id: 'long', name: 'ยาวตรง' }, { id: 'pony', name: 'หางม้า' }, { id: 'buns', name: 'มวยคู่' },
];
export const HAIR_COLORS = [
  { name: 'น้ำตาลเข้ม', hex: '#5a3524' }, { name: 'ดำ', hex: '#2b2530' }, { name: 'น้ำตาลอ่อน', hex: '#9a6238' }, { name: 'บลอนด์', hex: '#e8bd62' }, { name: 'แดงส้ม', hex: '#c9502c' },
  { name: 'ชมพู', hex: '#ee8fae' }, { name: 'ม่วง', hex: '#8d6bc9' }, { name: 'ฟ้า', hex: '#4b9fd6' }, { name: 'เขียวมินต์', hex: '#5fbf9c' }, { name: 'เทาเงิน', hex: '#c3c6d1' },
];
export const SKINS = [
  { name: 'พีช', hex: '#f8c8a2' }, { name: 'งาช้าง', hex: '#ffdcc0' }, { name: 'น้ำผึ้ง', hex: '#e8ab78' }, { name: 'แทน', hex: '#cf8d5f' }, { name: 'น้ำตาล', hex: '#a8673f' }, { name: 'เข้ม', hex: '#7a4630' },
];
export const MOODS = ['ปกติ', 'ยิ้มกว้าง', 'หัวเราะ', 'ขยิบตาแลบลิ้น', 'เท่ ๆ', 'เขิน'];
export const GLASSES = ['ไม่ใส่', 'กลมกรอบทอง', 'เหลี่ยมกรอบหนา', 'กันแดดนักบิน', 'แคทอาย', 'สปอร์ต Y2K'];
export const WING_COLORS = [
  { name: 'สีเดิม', hex: null }, { name: 'แดง', hex: '#9e2334' }, { name: 'น้ำเงิน', hex: '#2a68b0' }, { name: 'เขียว', hex: '#4f9a4c' }, { name: 'ทอง', hex: '#e0a838' }, { name: 'ชมพูม่วง', hex: '#b04a8c' },
  { name: 'ฟ้าน้ำทะเล', hex: '#3fb9c4' }, { name: 'ส้ม', hex: '#dc6c26' }, { name: 'เทาเงิน', hex: '#8b97a8' }, { name: 'เขียวเข้ม', hex: '#276a46' }, { name: 'ม่วง', hex: '#5a3580' },
];
export const LOOK_VERSION = 2;
// จำนวนตัวเลือกของแต่ละช่อง · ปีกตรวจแยกเพราะเก็บเป็นชื่อ
export const LOOK_PARTS = { sex: SEXES.length, fit: FITS.length, hair: HAIRS.length, hairColor: HAIR_COLORS.length, skin: SKINS.length, mood: MOODS.length, glasses: GLASSES.length };

const pick = (rand, n) => Math.floor(rand() * n);
// ทรงผมเริ่มต้นสุ่มตามเพศ ผู้เล่นเปลี่ยนข้ามกันได้
export function randomLook(rand = Math.random) {
  const sex = pick(rand, 2);
  return { v: LOOK_VERSION, sex, fit: pick(rand, FITS.length), hair: pick(rand, 4) + sex * 4, hairColor: pick(rand, HAIR_COLORS.length), skin: pick(rand, SKINS.length), mood: 0, glasses: 0 };
}
const isIndex = (v, n) => Number.isInteger(v) && v >= 0 && v < n;
// ตัวละครที่บันทึกไว้ก่อนมีร่างใหม่: ชุดลำลองเดิมเทียบชุดที่ใกล้ที่สุด นอกนั้นเลือกจากเลขเดิมให้ได้ผลเหมือนกันทุกครั้ง
const OLD_CASUAL = { 5: 0, 6: 2, 7: 1, 8: 4, 9: 10 }; // ฮู้ดดี้ สก็อต แจ็กเก็ต คาเฟ่ ฮาวาย
export function upgradeLook(raw) {
  const n = (key) => (Number.isInteger(raw[key]) && raw[key] >= 0 ? raw[key] : 0);
  const casual = OLD_CASUAL[n('armor') - 2];
  const seed = n('cls') * 7 + n('body') * 3 + n('outfit') + n('skin');
  const long = n('cls') === 2 || n('cls') === 3;
  return {
    v: LOOK_VERSION, sex: long ? 1 : 0, fit: casual ?? seed % FITS.length, hair: (seed % 4) + (long ? 4 : 0), hairColor: (n('helmColor') + n('cls')) % HAIR_COLORS.length,
    skin: n('skin') % SKINS.length, mood: n('mood'), glasses: n('glasses'), ...(raw.wing ? { wing: raw.wing } : {}), ...(raw.wingColor ? { wingColor: raw.wingColor } : {}),
  };
}
// ใช้กรองทุกทางที่รับตัวละครเข้ามา ทั้งจากเครื่องเพื่อน บัญชี และที่จำไว้ในเครื่อง
// ค่าที่ไม่ถูกต้องสุ่มให้แทน ตัวละครต้องมีหน้าตาเสมอ
export function cleanLook(raw, rand = Math.random) {
  const fallback = randomLook(rand);
  if (!raw || typeof raw !== 'object') return fallback;
  const look = raw.v === LOOK_VERSION ? raw : upgradeLook(raw);
  const out = { v: LOOK_VERSION };
  for (const [key, count] of Object.entries(LOOK_PARTS)) out[key] = isIndex(look[key], count) ? look[key] : fallback[key];
  if (equippedWing(look)) out.wing = look.wing;
  if (look.wingColor && isIndex(look.wingColor, WING_COLORS.length)) out.wingColor = look.wingColor;
  return out;
}
