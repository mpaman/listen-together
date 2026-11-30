// คำแนะนำสั้นๆ ของลานประลอง (Man ขอ 2026-11-30: ข้อความเดิมยาว ไม่อยากอ่าน)
// หลัก: บรรทัดละไม่กี่คำ ไม่มีตัวเลขตอนสู้ · ตัวเลขละเอียดอยู่ในการ์ดอาชีพใต้ "ดูตัวเลข" ที่เดียว
import { CHARGES, SKILLS, STATUS_KINDS, WEAPONS } from './arena-rules.js';

// hit = กดตี · hold = กดตีค้าง · skill = Q · tags = ผลของ Q ที่อ่านจากตัวเลขในกติกาไม่ได้
export const CLASS_LINES = {
  sword: { hit: 'ฟันกว้าง', hold: 'แทงพุ่ง', skill: 'รับแล้วสวน ทำให้มึน', tags: ['กันดาเมจ', 'ตีลูกยิงกลับ'] },
  dagger: { hit: 'แทงรัว', hold: 'แทงหลัง ×2', skill: 'มีดพิษ ทำให้ช้า', tags: ['บล็อกได้'] },
  hammer: { hit: 'ทุบเป็นวง', hold: 'ทุบรอบตัว มึน', skill: 'กระโจนทุบ ทำให้ลอย', tags: ['พื้นแตก', 'กระโดดหลบได้'] },
  spear: { hit: 'จิ้มไกล', hold: 'แทงทะลุบล็อก', skill: 'หอกผุดเป็นแนว', tags: ['กระโดดหลบได้'] },
  bow: { hit: 'ยิงเร็ว', hold: 'ยิงแรง', skill: 'วางกับดัก แล้วรีบเดินออก', tags: ['โดนได้ทุกคน'] },
  staff: { hit: 'ไฟลูกใหญ่', hold: 'ไฟยักษ์', skill: 'แช่แข็งขารอบตัว', tags: ['กระโดดหลบได้'] },
  shield: { hit: 'กระแทกโล่', hold: 'ดันกระเด็น', skill: 'พุ่งชน ทำให้มึน', tags: [] },
};

// keys = ชื่อปุ่มจริงของเครื่องนี้ { hit, skill } · คืน [[ปุ่ม, คำ], …]
export function classRows(kind, keys) {
  const line = CLASS_LINES[kind];
  if (!line) return [];
  return [[keys.hit, line.hit], ['ค้าง', line.hold], [keys.skill, line.skill]];
}

// ป้ายผลของสกิล: ดาเมจ → สถานะ (ดึงจากกติกา เปลี่ยนค่าแล้วป้ายตามเอง) → คำเสริม
export function skillChips(key) {
  const s = SKILLS[key];
  if (!s) return [];
  const dmg = s.dmg ?? s.counter;
  return [
    ...(dmg ? [{ text: `${dmg} ดาเมจ` }] : []),
    ...STATUS_KINDS.filter((kind) => s[kind] > 0).map((kind) => ({ kind, text: `${s[kind] / 1000} วิ` })),
    ...(CLASS_LINES[s.cls]?.tags ?? []).map((text) => ({ text })),
  ];
}

// ---------- คำเตือนตอนพลาด: ขึ้นอย่างละครั้งต่อแมตช์ ----------
// key = ชื่อ action ใน keybinds ที่โชว์เป็นปุ่มนำหน้า (null = ไม่มีปุ่ม)
export const MISS_TIPS = {
  whiff: { key: 'skill', text: 'กดตอนเขากำลังฟัน' },
  ownTrap: { key: null, text: 'วางกับดักแล้วรีบเดินออก' },
  trap: { key: 'jump', text: 'กระโดดข้ามกับดักได้' },
  jump: { key: 'jump', text: 'ท่านี้กระโดดหลบได้' },
  early: { key: null, text: 'ค้างปุ่มตีให้นานกว่านี้' },
};
// เราโดนตีแบบนี้ ควรเตือนข้อไหน (null = ไม่ต้อง)
export function missTipForHit(ev, myId) {
  if (ev.target !== myId || ev.blocked) return null;
  if (ev.weapon === 'trap') return ev.by === myId ? 'ownTrap' : 'trap';
  const spec = SKILLS[ev.weapon] ?? CHARGES[ev.weapon] ?? WEAPONS[ev.weapon];
  return spec?.ground || spec?.type === 'slam' ? 'jump' : null;
}

// ---------- นับว่าเล่นอาชีพนี้ไปกี่ครั้ง ----------
export const TIP_TIMES = 3; // เล่นครบเท่านี้ = รู้แล้ว ไม่ต้องขึ้นอีก
const KEY = 'duel-tip-seen';
// เปิดคำสอนกลับ = อยากเห็นใหม่ → นับใหม่
export function resetTips(storage) {
  try {
    (storage ?? globalThis.localStorage).removeItem(KEY);
  } catch {
    // เก็บไม่ได้อยู่แล้ว = ขึ้นทุกครั้งอยู่แล้ว
  }
}
// ปุ่มตีที่จะบอกผู้เล่น: จอสัมผัส = ปุ่มบนจอ · ไม่ล็อกเมาส์ (Mac/trackpad) = คีย์บอร์ด เพราะนิ้วใช้ลากกล้องอยู่
export function hitLabel({ touch, drag, swapped, key }) {
  if (touch) return 'ตี';
  if (drag) return key;
  return swapped ? 'คลิกขวา' : 'คลิก';
}
// คืน true = ยังควรขึ้น (และนับครั้งนี้ไปแล้ว) · เก็บไม่ได้ (โหมดส่วนตัว) = ขึ้นตามปกติ
export function shouldTip(kind, storage) {
  try {
    const store = storage ?? globalThis.localStorage;
    const parsed = JSON.parse(store.getItem(KEY) ?? '{}');
    const seen = parsed && typeof parsed === 'object' ? parsed : {};
    const n = Number(seen[kind]) || 0;
    if (n >= TIP_TIMES) return false;
    store.setItem(KEY, JSON.stringify({ ...seen, [kind]: n + 1 }));
    return true;
  } catch {
    return true;
  }
}
