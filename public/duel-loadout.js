// ชุดสกิลที่ผู้เล่นจัดไว้ของแต่ละอาชีพ จำในเครื่องและตามบัญชีไป (prefs.js)
// เก็บเป็นข้อความสั้น "sword:riftwave,riftburst,riftcut;dagger:…" เพราะช่องตั้งค่าของบัญชีรับไม่เกิน 200 ตัวอักษร
// ไม่ตรวจชื่อสกิลที่นี่: หน้าเลือกสกิลกับ server ตรวจด้วย cleanSkills อยู่แล้ว (ไฟล์นี้โหลดก่อนเปิดเกม ต้องเบา)
export const SKILLS_KEY = 'duel-skills';
const SLOTS = ['q', 'r', 'v'];

export function parseSkills(text) {
  const rows = String(text ?? '').split(';').map((row) => row.split(':')).filter(([cls, keys]) => cls && keys);
  return Object.fromEntries(rows.map(([cls, keys]) => {
    const list = keys.split(',');
    return [cls, Object.fromEntries(SLOTS.map((slot, i) => [slot, list[i]]).filter(([, key]) => key))];
  }));
}
export const formatSkills = (all) => Object.entries(all).map(([cls, skills]) => `${cls}:${SLOTS.map((slot) => skills[slot] ?? '').join(',')}`).join(';');

export function readSkills(cls, storage) {
  try {
    return parseSkills((storage ?? globalThis.localStorage).getItem(SKILLS_KEY))[cls];
  } catch {
    return undefined; // โหมดส่วนตัว: ใช้ชุดเริ่มต้น
  }
}
// คืน true = จำไว้แล้ว
export function saveSkills(cls, skills, storage) {
  try {
    const store = storage ?? globalThis.localStorage;
    store.setItem(SKILLS_KEY, formatSkills({ ...parseSkills(store.getItem(SKILLS_KEY)), [cls]: skills }));
    return true;
  } catch {
    return false;
  }
}
