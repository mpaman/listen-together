// ตั้งค่าของเครื่องนี้ในลานเล่น: คุณภาพภาพ + ความไวกล้อง (จำใน localStorage ไม่ส่งให้คนอื่น)
// คุณภาพลดได้แค่ "ภาพ" (ความละเอียด เงา ลายผิว ของตกแต่ง จำนวนอนุภาค) · กติกา ระยะสกิล วงเตือน และดาเมจเท่ากันทุกระดับ
// เพราะเครื่องช้าต้องสู้กับเครื่องแรงได้แฟร์ (Man 11-30) · ไฟล์นี้ไม่ใช้ DOM/three จะได้เทสใน Node ได้

// height = วาดสูงกี่พิกเซลแล้วขยาย (Infinity = ตามจอ) · dpr = เพดานความหนาแน่นจอ · shadow = ขนาดแผนที่เงา (0 = ปิด)
// shadowEvery = วาดเงาใหม่ทุกกี่เฟรม · surface = ลายผิว · decor = หญ้า/ดอกไม้/กรวดเหลือกี่ส่วน · fx = จำนวนอนุภาคกี่ส่วน
// glowFx = โดม/กำแพงแสงของสกิล · lamps = ไฟจริงตามเสา/กองไฟ (ปิดแล้วหลอดยังสว่าง)
export const TIERS = [
  { grass: 0, steps: 1, bump: 0, label: 'ประหยัดสุด', height: 300, dpr: 1, shadow: 0, shadowEvery: 1, surface: false, decor: 0, fx: 0.25, glowFx: false, bloom: false, lamps: false, rain: 0.25 },
  { grass: 4000, steps: 1, bump: 0, label: 'ต่ำ', height: 480, dpr: 1, shadow: 0, shadowEvery: 1, surface: false, decor: 0.3, fx: 0.4, glowFx: false, bloom: false, lamps: false, rain: 0.4 },
  { grass: 14000, steps: 8, bump: 1, label: 'กลาง', height: 720, dpr: 1, shadow: 1024, shadowEvery: 2, surface: true, decor: 0.7, fx: 0.7, glowFx: true, bloom: false, lamps: true, rain: 0.7 },
  { grass: 44000, steps: 18, bump: 1, label: 'คมสุด', height: Infinity, dpr: 2, shadow: 4096, shadowEvery: 1, surface: true, decor: 1, fx: 1, glowFx: true, bloom: true, lamps: true, rain: 1 },
];
export const AUTO = 'auto';
export const SENS = { min: 20, max: 300, def: 100, step: 5 }; // เปอร์เซ็นต์ของความไวเดิม
const STORE_KEY = 'lounge-settings';

// Mac ส่วนใหญ่ใช้ trackpad ล็อกเมาส์แล้วเล่นยาก → เริ่มแบบไม่ล็อก (iPad ก็บอกว่าเป็น Mac แต่มีจอสัมผัส จึงไม่นับ)
export const isMac = (nav = globalThis.navigator) => /^Mac/.test(nav?.platform ?? '') && !(nav?.maxTouchPoints > 1);

// ค่าที่เก็บไว้เสีย/ไม่มี → ค่าเริ่มต้น
export function cleanSettings(raw, mac = isMac()) {
  const quality = TIERS.some((t) => t.label === raw?.quality) ? raw.quality : AUTO;
  const n = Number(raw?.sens);
  const sens = raw?.sens !== null && Number.isFinite(n) && n > 0 ? Math.min(SENS.max, Math.max(SENS.min, Math.round(n))) : SENS.def;
  // drag = ไม่ล็อกเมาส์ในลานประลอง (ลาก = หมุนกล้อง · คลิก = ตี)
  const drag = typeof raw?.drag === 'boolean' ? raw.drag : mac;
  const tips = raw?.tips !== false; // คำสอนในลานประลอง (คนเล่นเป็นแล้วปิดได้)
  const aim = raw?.aim !== false; // กดปุ่มสกิลค้างดูระยะ (ปิด = ออกท่าทันทีตอนกด)
  return { quality, sens, drag, tips, aim };
}

function load() {
  try {
    return cleanSettings(JSON.parse(localStorage.getItem(STORE_KEY) ?? 'null'));
  } catch {
    return cleanSettings(null); // localStorage ใช้ไม่ได้ (โหมดส่วนตัว) → ค่าเริ่มต้น
  }
}
let state = load();
const listeners = new Set();
export const settings = () => state;
export function setSettings(patch) {
  state = cleanSettings({ ...state, ...patch });
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(state));
  } catch {
    // เก็บไม่ได้ก็ใช้ได้ในรอบนี้
  }
  for (const fn of listeners) fn(state);
}
export const onSettings = (fn) => listeners.add(fn);

// ---------- อัตโนมัติ ----------
// เฟรมช้าต่อเนื่อง → ลดทีละระดับจนลื่น · ไม่ปรับขึ้นเอง (ขึ้นๆ ลงๆ แล้วภาพกระตุกทุกครั้งที่เปลี่ยน)
const WINDOW_MS = 2500;
const SLOW_FPS = 50; // เดิม 38: การ์ดจอออนบอร์ดได้ราว 40 ที่คมสุด เลยค้างช้าโดยไม่ลดให้
const STRIKES = 2; // ช้าติดกันกี่ช่วงถึงลด (โหลดฉาก/สลับแท็บช้าชั่วคราวไม่นับ)
const GAP_MS = 400; // เฟรมห่างกันเกินนี้ = แท็บถูกพัก ไม่ใช่เครื่องช้า

export function createAutoTier({ start, onDrop }) {
  let tier = start;
  let frames = 0;
  let since = null;
  let last = null;
  let strikes = 0;
  const restart = (now) => {
    frames = 0;
    since = now;
  };
  return {
    tier: () => tier,
    // เรียกทุกเฟรมที่วาดจริง
    frame(now) {
      if (since === null || now - last > GAP_MS) restart(now);
      else frames += 1;
      last = now;
      if (now - since < WINDOW_MS) return;
      const fps = (frames * 1000) / (now - since);
      strikes = fps < SLOW_FPS ? strikes + 1 : 0;
      restart(now);
      if (strikes < STRIKES || tier === 0) return;
      strikes = 0;
      tier -= 1;
      onDrop(tier);
    },
  };
}
