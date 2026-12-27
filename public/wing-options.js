export const WARDROBE_WINGS = [
  { id: 'seraph', name: 'เทวทูตสี่ปีก', trail: 0xffe2a0 },
  { id: 'raven', name: 'ราชันปีกดำ', trail: 0x8fa4ff },
  { id: 'aurora', name: 'หงส์แสงเหนือ', trail: 0x86f4ff },
  { id: 'phoenix', name: 'พญาฟีนิกซ์เพลิง', trail: 0xff6e18 },
  { id: 'lunaria', name: 'ผีเสื้อผลึกจันทรา', trail: 0xbf93ff },
];

// ช่วงนี้ทุกคนสวมปีกได้เลย (Man สั่ง 2026-12-24) · อยากให้ต้องผ่านด่านก่อน เปลี่ยนเป็น false ที่เดียวพอ
export const WINGS_FOR_ALL = true;

// เมื่อปิดค่านี้ ปีกเป็นรางวัลผ่านด่าน เซิร์ฟเวอร์เป็นคนถอดออกจากหน้าตาที่ส่งให้ทุกคนถ้ายังไม่ผ่าน (server/parkour.js)
// ฝั่งหน้าเว็บจึงวาดตามที่ได้รับ และให้ลองปีกในตู้เสื้อผ้าได้เสมอ
export const canEquipWings = (parkourPassed = true) => parkourPassed === true;

export function equippedWing(look, allowed = canEquipWings()) {
  const index = look?.wing;
  return allowed && Number.isInteger(index) && index > 0 ? WARDROBE_WINGS[index - 1] ?? null : null;
}
