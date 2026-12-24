// ชุดคนทั่วไป: ชื่อ สี และเนื้อผ้า · ไม่มี three.js เพื่อให้เมนูและ server ใช้ร่วมได้
export const FASHION_START = 5; // หมายเลขชุดต่อจากอาชีพทั้งห้า
export const FASHION_NAMES = ['ฮู้ดดี้สตรีท', 'เชิ้ตลายสก็อต', 'แจ็กเก็ตหนัง', 'นิตคาเฟ่', 'ฮาวายหน้าร้อน'];
export const MOOD_NAMES = ['ปกติ', 'ยิ้มกว้าง', 'หัวเราะ', 'ขยิบตาแลบลิ้น', 'เท่ ๆ', 'เขิน'];
export const GLASSES_NAMES = ['ไม่ใส่', 'กลมกรอบทอง', 'เหลี่ยมกรอบหนา', 'กันแดดนักบิน', 'แคทอาย', 'สปอร์ต Y2K'];

// เนื้อผ้า: [โลหะ, ความหยาบ, เส้นใย] แบบเดียวกับ lounge-fabric.js
const knit = [0, .95, 1], cotton = [0, .86, .55], denim = [0, .82, .8], leather = [.02, .46, 0], metal = [.88, .28, 0], rubber = [0, .7, 0];
// หมึกแต่ละตัว = หน้าที่ของสี + ความเข้ม + เนื้อผ้า · เลขสีเป็นแค่ป้าย สีจริงมาจากแถวข้างล่าง
const LIST = {
  knit: ['base', 1, knit], knitDeep: ['base', .74, knit], knitPale: ['base', 1.18, knit],
  cotton: ['base', 1, cotton], cottonDeep: ['base', .72, cotton],
  denim: ['base', 1, denim], denimDeep: ['base', .7, denim], denimPale: ['base', 1.5, denim],
  hideMain: ['base', 1, leather], hideDeep: ['base', .62, leather], hidePale: ['base', 1.55, leather],
  print: ['cloth', 1, cotton], printDeep: ['cloth', .7, cotton],
  inner: ['light', 1, cotton], innerDeep: ['light', .84, cotton],
  zip: ['trim', 1, metal], stitch: ['trim', 1, cotton],
  strap: ['hide', 1, leather], strapDeep: ['hide', .66, leather],
  pop: ['gem', 1, cotton], dark: ['dark', 1, rubber], darkSoft: ['dark', 1.3, cotton], sole: ['fur', 1, rubber], soleDeep: ['fur', .8, rubber],
};
export const INK = Object.fromEntries(Object.keys(LIST).map((name, i) => [name, 0x0a0b10 + i * 0x070503]));
const byHex = new Map(Object.entries(LIST).map(([name, row]) => [INK[name], row]));
export const inkOf = (hex) => byHex.get(hex) ?? null;

// base, light, cloth, trim, hide, gem, dark, fur, ผิว, ลาย · เสื้อกับกางเกงมีแถวของตัวเอง เลือกสีแยกกันได้
const ORIGINAL = [
  { top: ['เซจ', 0x6f8f83, 0xf3eee2, 0x55524a, 0xc8cdd3, 0x3d332c, 0xe8683f, 0x23262d, 0xece6d8, 'matte', 'plain'],
    legs: ['กากี', 0x7d7257, 0xf3eee2, 0x55524a, 0xc8cdd3, 0x4a3b2d, 0xe8683f, 0x2a2c32, 0xf0ebdf, 'matte', 'plain'] },
  { top: ['แดงแคนาดา', 0x35527a, 0xf1ede4, 0xa8352f, 0xe6c58a, 0x6d4328, 0xe8b04a, 0x1f2430, 0xf0ebdf, 'matte', 'tartan'],
    legs: ['ยีนส์ฟอก', 0x4a6f9c, 0xdfe8f0, 0xa8352f, 0xd19a4c, 0x6d4328, 0xb23a34, 0x22283a, 0xf4f0e6, 'matte', 'plain'] },
  { top: ['หนังดำ', 0x2b2a30, 0xe9e6df, 0x3a3a42, 0xcfd4db, 0x2c2321, 0x9c2733, 0x18181c, 0xd8d3c8, 'satin', 'plain'],
    legs: ['ยีนส์ดำ', 0x33353d, 0xa9adb8, 0x3a3a42, 0xcfd4db, 0x3a2a22, 0x9c2733, 0x17171b, 0x2a2a2e, 'satin', 'plain'] },
  { top: ['ครีมลาเต้', 0xe4d2b2, 0xfbf6ec, 0x6a5140, 0xb98b4e, 0x5a3420, 0x3f6b52, 0x2c2420, 0xf0e8d8, 'matte', 'plain'],
    legs: ['น้ำตาลคั่ว', 0x6f5645, 0xfbf6ec, 0x6a5140, 0xc79a55, 0x63381f, 0x3f6b52, 0x2c2018, 0x4a3426, 'matte', 'pinstripe'] },
  { top: ['ทะเลใต้', 0xe9dcc0, 0xfff0d0, 0x1f7c84, 0xf4c15a, 0x7a4b2c, 0xef6a4c, 0x23343a, 0xfaf3e2, 'matte', 'star'],
    legs: ['ทรายอุ่น', 0xe6d6b4, 0xffffff, 0x1f7c84, 0xb98b4e, 0x8a5732, 0xef6a4c, 0x3a2d24, 0xf0e2c6, 'matte', 'plain'] },
];
const DYES = [
  ['แดงอิฐ', 0xa8433a, 0xf5e6d6, 0x34405a], ['บลูยีนส์', 0x3f6ea6, 0xf2f4f5, 0x2b3345], ['โอลีฟ', 0x6d7d43, 0xf4efd9, 0x4a3b2d],
  ['มัสตาร์ด', 0xd9a136, 0xfff6de, 0x3b4a5e], ['กุหลาบ', 0xc9718c, 0xfff0ee, 0x4b3a4d], ['มินต์', 0x6fb5ae, 0xf7fbf6, 0x35505a],
  ['ส้มเผา', 0xc9652f, 0xfbebd6, 0x3d332c], ['เทาควัน', 0x808894, 0xf4f5f6, 0x2f343d], ['เขียวสน', 0x2f5a46, 0xf0ead8, 0x5b4632],
  ['ลาเวนเดอร์', 0x8a78b0, 0xf6f1fb, 0x3a3450],
];
const PRINTED = new Set([1, 4]); // เสื้อสองตัวนี้ทอลายทั้งตัว สีที่เลือกจึงไปอยู่ที่ช่องผ้าลาย

// คืนแถวรูปแบบเดียวกับ SCHEMES ใน lounge-palette.js · color 0 = สีที่ออกแบบมา
export function fashionScheme(style, color, slot) {
  const base = ORIGINAL[style]?.[slot === 'legs' ? 'legs' : 'top'];
  if (!base) return null;
  const dye = DYES[color - 1];
  if (!dye) return base;
  const [name, main, pale, second] = dye;
  const printed = slot !== 'legs' && PRINTED.has(style);
  return [name, printed ? base[1] : main, pale, printed ? main : second, ...base.slice(4)];
}
