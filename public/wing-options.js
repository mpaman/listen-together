export const WARDROBE_WINGS = [
  { id: 'solar', name: 'สุริยันสิงโตทอง', trail: 0xffc462 },
  { id: 'drake', name: 'มังกรไวกิ้ง', trail: 0xe48444 },
  { id: 'spectral', name: 'กระดูกวิญญาณ', trail: 0xc170ff },
  { id: 'verdant', name: 'พฤกษาเอลฟ์', trail: 0xb1f189 },
  { id: 'shadow', name: 'คมเงา', trail: 0xa670f6 },
];

// เมื่อเปิดระบบรางวัลภายหลัง ให้รับผลผ่านด่านจากโปรไฟล์ที่เซิร์ฟเวอร์ยืนยัน
export const WINGS_UNLOCKED_BY_DEFAULT = true;
export const canEquipWings = (parkourPassed = false) => WINGS_UNLOCKED_BY_DEFAULT || parkourPassed === true;

export function equippedWing(look, allowed = canEquipWings()) {
  const index = look?.wing;
  return allowed && Number.isInteger(index) && index > 0 ? WARDROBE_WINGS[index - 1] ?? null : null;
}
