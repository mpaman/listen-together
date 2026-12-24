// ชุดสีที่ออกแบบแยกตามอาชีพ: เลือก "แดง" แล้วได้ทั้งชุดที่เข้ากัน ไม่ใช่เอาแดงทาทับทุกชิ้น
// แต่ละแถวเลือกคู่สีหลัก/รอง ผ้า ขอบโลหะ หนัง และอัญมณีให้มีสีเข้ม กลาง อ่อนครบ แล้วกำหนดผิวกับลายผ้าต่างกัน
import { FASHION_START, fashionScheme, inkOf } from './lounge-fashion-tones.js';
export const ROLES = ['fixed', 'base', 'light', 'cloth', 'trim', 'hide', 'gem', 'dark', 'fur'];
export const TONE_COUNT = ROLES.length;
const [FIXED, BASE, LIGHT, CLOTH, TRIM, HIDE, GEM, DARK, FUR] = ROLES.map((_, i) => i);

export const MOTIFS = ['plain', 'pinstripe', 'diamond', 'chevron', 'tartan', 'scale', 'star', 'wave'];
// ผิวของส่วนหลักและขอบ: [โลหะ, ความหยาบ] · null = ใช้ผิวเดิมของชิ้นนั้น
const FINISH = {
  polished: { base: [.86, .24], trim: [.90, .22] },
  brushed: { base: [.78, .46], trim: [.84, .38] },
  lacquer: { base: [.38, .26], trim: [.90, .24] },
  blackened: { base: [.62, .54], trim: [.70, .48] },
  satin: { base: null, trim: [.86, .30] },
  matte: { base: null, trim: [.60, .52] },
};

// base, light, cloth, trim, hide, gem, dark, fur, ผิว, ลาย
const SCHEMES = [
  { // อัศวิน: base = แผ่นเกราะ
    1: ['กุหลาบเหล็ก', 0x6b1723, 0xb23a3f, 0x262230, 0xf0c981, 0x33201f, 0xffd97a, 0x1c1016, 0xd9b3a0, 'lacquer', 'diamond'],
    2: ['ราชองครักษ์', 0x1c4b8a, 0x6c9fd3, 0xece3cc, 0xf2c55c, 0x54351f, 0x7fe6ff, 0x0f1c33, 0xdfe6ee, 'polished', 'pinstripe'],
    3: ['ทุ่งข้าวสาลี', 0x2c6e41, 0x8ab765, 0xe8c983, 0xd08f45, 0x50341f, 0xd4ff8f, 0x12261a, 0xe6d8a8, 'brushed', 'chevron'],
    4: ['สุริยเทพ', 0xb87f24, 0xf3d585, 0x7c1e2e, 0xfff1c9, 0x4c2519, 0xff5a4a, 0x2e1812, 0xf7e6bd, 'polished', 'star'],
    5: ['ดอกโบตั๋น', 0x83295f, 0xd57fa8, 0x2b2342, 0xf0b79c, 0x3d2130, 0xffa8ec, 0x1f1022, 0xf3cfdc, 'lacquer', 'wave'],
    6: ['ธารน้ำแข็ง', 0x1f8794, 0xa9ebe8, 0x163d58, 0xe9f5f8, 0x2c4650, 0x86ffff, 0x0c222e, 0xe4fbff, 'polished', 'scale'],
    7: ['เตาหลอม', 0xb84f1a, 0xf0a04e, 0x2d2b34, 0x433634, 0x33231d, 0xfff27d, 0x1b1416, 0xe9b98a, 'brushed', 'chevron'],
    8: ['พายุเงิน', 0x66727f, 0xc9d2db, 0x33476a, 0xf3f6f9, 0x3b3f49, 0x93d6ff, 0x1c212b, 0xdadfe6, 'brushed', 'pinstripe'],
    9: ['ป่าสนโบราณ', 0x17452f, 0x4d8a5d, 0x74222a, 0xc39549, 0x3a2719, 0xff8650, 0x0b1a13, 0xc9c39c, 'blackened', 'tartan'],
    10: ['คืนเดือนดับ', 0x35204d, 0x7a58a3, 0xb9a3d4, 0xcfd3e2, 0x2a2030, 0xdea6ff, 0x150c20, 0xcabfe0, 'lacquer', 'star'],
  },
  { // คนเถื่อน: base = หนัง ใช้โทนดิน สีที่เลือกไปอยู่บนผ้าและหนังอ่อน
    1: ['โลหิตสงคราม', 0x4b211f, 0x9c3a2c, 0xb5272d, 0xd9a35a, 0x321a18, 0xffc265, 0x1b0f10, 0xe9d0b0, 'matte', 'tartan'],
    2: ['ธารฟยอร์ด', 0x2f3a4c, 0x4f7aa4, 0x2c66a8, 0xb9c4cf, 0x4a3022, 0x8fe0ff, 0x141a24, 0xe8edf0, 'matte', 'tartan'],
    3: ['ลูกหลานพงไพร', 0x4a3a22, 0x7f9a4c, 0x4f8a3e, 0xc9924a, 0x33261a, 0xd6ff84, 0x181509, 0xd8c79a, 'matte', 'chevron'],
    4: ['หัวหน้าเผ่าทอง', 0x5a3a1c, 0xc2933f, 0xd79c28, 0xffe09a, 0x3c2415, 0xff6a3c, 0x20130b, 0xf6e4b6, 'satin', 'diamond'],
    5: ['หมอผีเบอร์รี', 0x45263c, 0xa8537f, 0xa13277, 0xe2b48f, 0x2f1c28, 0xff9fe2, 0x1a0f18, 0xecd3dc, 'matte', 'diamond'],
    6: ['นักล่าธารน้ำแข็ง', 0x2d474d, 0x6fb7b8, 0x2b97a2, 0xd9e6e6, 0x3c3029, 0x98ffff, 0x111f23, 0xf3fbfa, 'satin', 'wave'],
    7: ['เถ้าภูเขาไฟ', 0x33272a, 0xb55b28, 0xd9611c, 0xc58a55, 0x231a1b, 0xffe768, 0x130e10, 0x8e7a70, 'blackened', 'chevron'],
    8: ['หมาป่าเหมันต์', 0x454a53, 0x8a94a0, 0x6b7788, 0xd6dce2, 0x33302f, 0xa6dcff, 0x1a1c21, 0xeef1f4, 'satin', 'tartan'],
    9: ['ดรูอิดมอส', 0x2a3324, 0x5d7347, 0x23583a, 0xa98247, 0x3a281a, 0xffa35a, 0x10150d, 0xb5a77f, 'matte', 'wave'],
    10: ['เงาบรรพชน', 0x32253d, 0x6f5088, 0x552e74, 0xc1b7cc, 0x261b2a, 0xd8a0ff, 0x130d18, 0xcbbdd6, 'matte', 'diamond'],
  },
  { // จอมเวท: base = ผ้าคลุมยาว cloth = สาบและขอบ
    1: ['นักเวทเพลิง', 0x7a1a26, 0xd8573c, 0x2f1520, 0xf6cf7a, 0x3a1d1a, 0xffb347, 0x1f0c12, 0xe8c8a8, 'satin', 'wave'],
    2: ['โหรหลวง', 0x1d3f7d, 0x5d8fd6, 0xd8c68e, 0xf4d47a, 0x3b2b2a, 0x9beaff, 0x0e1a36, 0xe2e8f2, 'satin', 'star'],
    3: ['นักปรุงยา', 0x2f6a45, 0x94c46a, 0x6a4a86, 0xe0b45e, 0x4a3320, 0xdcff70, 0x11281b, 0xe0dcb0, 'satin', 'wave'],
    4: ['มหาปุโรหิต', 0xe0b04a, 0xfbe7ad, 0x8a2338, 0xfff3d2, 0x5a3220, 0xff6f61, 0x43210f, 0xfff0cc, 'polished', 'diamond'],
    5: ['ภาพลวงตา', 0x8e2f77, 0xe08bbd, 0x35205a, 0xf6c7a6, 0x3f2036, 0x9ff6ff, 0x240e2a, 0xf7d9e6, 'satin', 'star'],
    6: ['ผู้เรียกคลื่น', 0x1c7d8c, 0x8fe0dc, 0x17375f, 0xf0f8f4, 0x31484a, 0xaaffee, 0x0a2632, 0xe0f8f6, 'polished', 'scale'],
    7: ['ดวงตะวันรอน', 0xc65a20, 0xf7b25a, 0x56204a, 0xffe2a0, 0x42231a, 0xffe45c, 0x2a1016, 0xf2cfa2, 'satin', 'chevron'],
    8: ['หมอกจันทรา', 0x7c8798, 0xd7dee8, 0x3e4d6c, 0xf4f7fb, 0x3d3b42, 0xb0e2ff, 0x232935, 0xe8ecf2, 'satin', 'star'],
    9: ['แม่มดพงไพร', 0x1b4a33, 0x5a9161, 0x5b2338, 0xc79c52, 0x3a2719, 0xff9a5a, 0x0b1c14, 0xc4c096, 'matte', 'wave'],
    10: ['ผู้ใช้ความว่างเปล่า', 0x341b50, 0x8458b8, 0x15101f, 0xd4d0ea, 0x261a2c, 0xe08bff, 0x120a1c, 0xccc0e4, 'satin', 'diamond'],
  },
  { // นักธนู: base = เสื้อคลุมหนังนิ่ม โทนกลืนธรรมชาติ
    1: ['เมเปิลแดง', 0x7c2a26, 0xc2603d, 0x4a2a22, 0xe2b066, 0x54301f, 0xffe07a, 0x24110f, 0xe2c39a, 'satin', 'chevron'],
    2: ['เหยี่ยวฟ้า', 0x2a5583, 0x7fb0d2, 0x8a6a45, 0xdcc38a, 0x5a3a24, 0x9df0ff, 0x13202f, 0xe4e6de, 'satin', 'pinstripe'],
    3: ['ใบโคลเวอร์', 0x3d7d3c, 0xa0c65c, 0x71502c, 0xddb35c, 0x5b3b21, 0x76ffb4, 0x16280f, 0xe2dba4, 'satin', 'scale'],
    4: ['ทุ่งรวงทอง', 0xc0892c, 0xf0cf7c, 0x5d6b35, 0xffecb4, 0x6a4021, 0x64d59a, 0x382410, 0xf4e2b0, 'polished', 'chevron'],
    5: ['ลูกพลัมป่า', 0x7f3463, 0xc97b9f, 0x51612f, 0xe5b98d, 0x4c2c2a, 0xffb0e0, 0x23101e, 0xedcfd6, 'satin', 'wave'],
    6: ['นกกระเต็น', 0x1f8390, 0x84d5cc, 0xc86f33, 0xf0e3bd, 0x55402b, 0xffc06a, 0x0c262b, 0xe6f2e6, 'satin', 'scale'],
    7: ['จิ้งจอกเพลิง', 0xc1591f, 0xf3b26a, 0xf0e2c8, 0x5a3426, 0x4a2a1a, 0x76e08a, 0x2a130c, 0xfaeedd, 'matte', 'chevron'],
    8: ['พรานภูผา', 0x69727b, 0xb4bdc3, 0x5a4a3c, 0xd5dbe0, 0x4a3a2e, 0x9ae6d2, 0x1f2327, 0xe0e3e4, 'brushed', 'tartan'],
    9: ['เงาไพรลึก', 0x214a34, 0x587f52, 0x4f3a22, 0xb08a4b, 0x3e2a1b, 0xffb45e, 0x0d1b13, 0xbab58a, 'matte', 'scale'],
    10: ['พรานสนธยา', 0x44294f, 0x8a6aa0, 0x2d3a4f, 0xd3c2a4, 0x35242c, 0xbca4ff, 0x170e1c, 0xd2c5d8, 'satin', 'star'],
  },
  { // นักฆ่า: base เข้มเสมอเพื่ออ่านเป็นคนเงา สีที่เลือกอยู่บนผ้าพันคอ ขอบ และแสง
    1: ['เขี้ยวแดง', 0x271a1f, 0x6a2a33, 0xb3202f, 0xd8c3b8, 0x2c1c1d, 0xff5a4f, 0x130c10, 0x7d5a5c, 'blackened', 'chevron'],
    2: ['น้ำลึก', 0x172436, 0x33618f, 0x2368b4, 0xc4d6e6, 0x22242e, 0x72d6ff, 0x0b1220, 0x6f8aa5, 'blackened', 'wave'],
    3: ['งูพิษ', 0x1b2a20, 0x4b7a43, 0x4f9c3c, 0xc9d4a5, 0x2a2a1c, 0xc2ff4f, 0x0d150f, 0x7f9670, 'blackened', 'scale'],
    4: ['โจรสลัดทอง', 0x2c2320, 0x8b6428, 0xd29a29, 0xffe19a, 0x33221a, 0xffd34f, 0x15100d, 0xa88f64, 'polished', 'diamond'],
    5: ['ดอกไม้กลางคืน', 0x2b1b2e, 0x7d3868, 0xb43a86, 0xf0c3ca, 0x2c1a24, 0xff8fe0, 0x150c17, 0x94708a, 'lacquer', 'wave'],
    6: ['หิมะเงียบ', 0x1f3138, 0x4a8d95, 0x36b7c0, 0xe6f6f7, 0x263034, 0x8dffff, 0x0d181c, 0x9fc3c6, 'polished', 'diamond'],
    7: ['ถ่านคุ', 0x2a201d, 0x8a4320, 0xdf6a1e, 0xcfa47e, 0x2b1c16, 0xffc23e, 0x140e0c, 0x8f6d58, 'blackened', 'scale'],
    8: ['หมอกควัน', 0x33373f, 0x6d7683, 0x8f9aab, 0xe6ebf1, 0x2b2b2f, 0xc4e6ff, 0x16181c, 0xa9b1bb, 'brushed', 'pinstripe'],
    9: ['ด้วงป่า', 0x142a22, 0x35644a, 0x1f6a47, 0xb5945a, 0x261f16, 0xffa04c, 0x091410, 0x5f7a68, 'lacquer', 'scale'],
    10: ['จันทรุปราคา', 0x201530, 0x5b3d85, 0x62359a, 0xbdbad4, 0x211827, 0xc77dff, 0x0e0916, 0x75668f, 'blackened', 'star'],
  },
];
// ผ้าคลุม: พื้น ลายปัก เงาลาย จุดเด่น แถบขอบ
const CAPES = [
  [0xa31f2e, 0xf0c878, 0x6b1220, 0xfff0c9, 0x2a0f16], [0x1f5fa8, 0xf1d58a, 0x163f78, 0xeaf6ff, 0x0f2342],
  [0x3f9150, 0xf3e2a2, 0x276238, 0xfffbd9, 0x173322], [0xd99a2b, 0x7a1f2b, 0xf5d27c, 0xfff4d0, 0x5a1a1f],
  [0x9d3b80, 0xf4c3b2, 0x6a2159, 0xffe6f4, 0x35122f], [0x2fb3bf, 0xeafcff, 0x16707f, 0xffffff, 0x0f3c4a],
  [0xdb6a22, 0x2e2226, 0xf6b45e, 0xfff0bf, 0x3a1c14], [0x7d8899, 0xf1f4f8, 0x525d70, 0xd7ecff, 0x2c3340],
  [0x1f5a3b, 0xc99a50, 0x123a26, 0xf5e5b8, 0x0d2318], [0x4a2a63, 0xcfd2e0, 0x2f1945, 0xe9c8ff, 0x1a0f28],
];
// สีผมของทรงนักธนู: [ผมหลัก, ขนนก] เลือกเฉดที่ช่างผมใช้จริง ไม่ใช่สีสดทึบทั้งหัว
const HAIR = [
  [0x7c2a1e, 0xe8c27a], [0x2b4666, 0xd7e6f0], [0x4d6b3a, 0xf0d98a], [0xb98a45, 0x8a2436], [0x8c4468, 0xf4d3c4],
  [0x4f8f98, 0xf2fbfb], [0xa8542a, 0x2f2a33], [0x8b93a0, 0xdfe7f0], [0x243f31, 0xc2934a], [0x4a3260, 0xcfd0e6],
];
// ปีก: cloth, shell, trim, gleam, dark, leafVein
const WING_TONES = [
  [0x9e2334, 0x5c1826, 0xf2c878, 0xffb36b, 0x2b1016, 0xe08a6a], [0x2a68b0, 0x1a3d72, 0xf0d594, 0x8fe6ff, 0x0f1d38, 0x9cc4e6],
  [0x4f9a4c, 0x265f39, 0xe9cf86, 0xd0ff8c, 0x15291b, 0xb9dc86], [0xe0a838, 0x8a5a1c, 0xfff0c0, 0xffe07a, 0x4a2214, 0xf7d58c],
  [0xb04a8c, 0x6a265c, 0xf6cdb8, 0xff9fe6, 0x2e1130, 0xf0a3cc], [0x3fb9c4, 0x1b6a7c, 0xeffcff, 0x9cffff, 0x0e3240, 0xb9f2f0],
  [0xdc6c26, 0x7c3518, 0xf8cc88, 0xffe066, 0x2b1712, 0xf6a860], [0x8b97a8, 0x4e5a6c, 0xf3f6fa, 0xc6ebff, 0x232a36, 0xc9d2de],
  [0x276a46, 0x143d2a, 0xcba055, 0xffab5c, 0x0c1f16, 0x7fae7c], [0x5a3580, 0x33204e, 0xd2d2e6, 0xd994ff, 0x170d26, 0xa88ccc],
];

const valid = (color) => Number.isInteger(color) && color >= 1 && color <= 10;
// slot ใช้กับชุดคนทั่วไป: เสื้อและกางเกงมีโครงสีของตัวเอง และสีเดิม (0) ก็เป็นโครงที่ออกแบบไว้
export function colorway(id, color, slot = 'armor') {
  const row = id >= FASHION_START ? fashionScheme(id - FASHION_START, color ?? 0, slot) : valid(color) && SCHEMES[id]?.[color];
  if (!row) return null;
  const [name, base, light, cloth, trim, hide, gem, dark, fur, finish, motif] = row;
  return { name, tones: [0, base, light, cloth, trim, hide, gem, dark, fur], finish: FINISH[finish], motif: MOTIFS.indexOf(motif) };
}
export function hairway(color) {
  if (!valid(color)) return null;
  const [hair, feather] = HAIR[color - 1];
  return { name: 'ผม', tones: [0, hair, hair, feather, 0xe5aa50, 0x673829, 0x208561, 0x211928, 0xf2ac79], finish: FINISH.satin, motif: 0 };
}
export const capeTones = (color) => (valid(color) ? CAPES[color - 1] : null);
export const wingTones = (color) => (valid(color) ? WING_TONES[color - 1] : null);
// แถบสามสีสำหรับปุ่มเลือก ให้เห็นคู่สีจริงก่อนกด
export function swatchTones(kind, id, color) {
  if (!valid(color)) return null;
  if (kind === 'mantle') return CAPES[color - 1].slice(0, 3);
  if (kind === 'wing') return [WING_TONES[color - 1][0], WING_TONES[color - 1][1], WING_TONES[color - 1][2]];
  const way = kind === 'helm' && (id === 3 || id < 0) ? hairway(color) : colorway(id, color, kind);
  if (!way) return null; // ช่องที่ถอดออกไม่มีโครงสี
  const { tones } = way;
  return [tones[BASE], tones[CLOTH], tones[TRIM]];
}

// ---------- จับคู่สีเดิมในโมเดลกับหน้าที่ของมัน ----------
const group = (role, ...colors) => colors.map((c) => [c, role]);
const COMMON = [
  ...group(TRIM, 0xe5aa50, 0xb3bbc8, 0xca8744, 0xca9148, 0xd19254, 0xb78759),
  ...group(HIDE, 0x673829, 0x52251f, 0x38232b, 0x4a2b25, 0x855037, 0x46291c),
  ...group(DARK, 0x211928, 0x11101b),
];
const BY_CLASS = [
  [...group(BASE, 0x313952), ...group(LIGHT, 0x525f7a, 0xb3bbc8), ...group(CLOTH, 0x922338), ...group(GEM, 0xff371e, 0xff521d)],
  [...group(BASE, 0x643324), ...group(LIGHT, 0x9a5b39), ...group(CLOTH, 0xa44027, 0x8e3826),
    ...group(FUR, 0xd8b489, 0xefd3a5, 0xc69768, 0xe6c396, 0xf4dcb0, 0xbd936b, 0xe3bb86, 0xb7885b), ...group(HIDE, 0x8a5134)],
  [...group(BASE, 0x4a1a4f), ...group(LIGHT, 0x803e98), ...group(CLOTH, 0x741e60, 0x81366e), ...group(GEM, 0xc1fa50)],
  [...group(BASE, 0x39573b), ...group(LIGHT, 0x758149), ...group(CLOTH, 0x606a29, 0x485727), ...group(GEM, 0x208561)],
  [...group(BASE, 0x211e2c), ...group(LIGHT, 0x524865, 0x44384e, 0x493750, 0x2b2334, 0x493a57, 0x766780, 0x51435f),
    ...group(CLOTH, 0x522c72, 0x372440, 0x493d59), ...group(DARK, 0x171321), ...group(GEM, 0xcb89ff), ...group(FUR, 0x70697d, 0x91899c)],
];
const maps = BY_CLASS.map((rows) => new Map([...COMMON, ...rows]));
const HAIRS = new Set([0x2d1919, 0x39201d, 0x381d1c, 0x532e25, 0x632d1c, 0x52261b, 0x703323, 0x63311e, 0x773621, 0x43221b, 0x59332a, 0x44201b, 0x652719]);
const lum = (hex) => {
  const c = [16, 8, 0].map((s) => (((hex >> s) & 255) / 255) ** 2.2);
  return .2126 * c[0] + .7152 * c[1] + .0722 * c[2];
};
const REFS = [
  [0, 0x313952, 0x525f7a, 0x922338, 0xe5aa50, 0x673829, 0xff521d, 0x211928, 0xe6c396],
  [0, 0x643324, 0x9a5b39, 0xa44027, 0xca8744, 0x673829, 0xff521d, 0x211928, 0xe6c396],
  [0, 0x4a1a4f, 0x803e98, 0x741e60, 0xe5aa50, 0x673829, 0xc1fa50, 0x211928, 0xe6c396],
  [0, 0x39573b, 0x758149, 0x606a29, 0xca9148, 0x673829, 0x208561, 0x211928, 0xe6c396],
  [0, 0x211e2c, 0x524865, 0x522c72, 0xb3bbc8, 0x673829, 0xcb89ff, 0x211928, 0x91899c],
];
// คืน [หน้าที่, ความสว่างเทียบสีหลักของหน้าที่นั้น] · 0 = สีคงที่ เช่น ผิว กระดูก เครา
export function toneOf(slot, id, hex) {
  if (['person', 'weapon', 'mood', 'glasses', 'santa'].includes(slot)) return [FIXED, 1];
  if (id >= FASHION_START) {
    const ink = inkOf(hex);
    return ink ? [ROLES.indexOf(ink[0]), ink[1]] : [FIXED, 1];
  }
  if (slot === 'helm' && (id === 3 || id < 0)) {
    if (HAIRS.has(hex)) return [BASE, clamp(Math.sqrt(lum(hex) / lum(0x532e25)), .5, 1.6)];
    if ([0x944c2b, 0x572319].includes(hex)) return [CLOTH, hex === 0x572319 ? .4 : 1];
    return [FIXED, 1];
  }
  const role = maps[id]?.get(hex) ?? FIXED;
  if (!role) return [FIXED, 1];
  return [role, clamp(Math.sqrt(lum(hex) / lum(REFS[id][role])), .55, 1.45)];
}
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
