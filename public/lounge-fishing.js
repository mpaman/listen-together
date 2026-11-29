// ตกปลาที่สระ (Man 11-29 รอบ 29): ยืนริมน้ำ/ปลายสะพาน กด E เหวี่ยงเบ็ด → รอทุ่นจม → กด E ทันเวลา = ได้ปลา
// ส่วนคำนวณล้วน (ไม่แตะ three.js / DOM) → test ด้วย node ได้ · lounge.js เป็นคนเรียกตามเวลา
// คิดที่เครื่องผู้เล่นเอง (ไม่ผ่าน server): ปลาไม่ได้แย่งกัน ไม่มีของรางวัล แค่สนุก + สะสมไว้ในเครื่อง

// weight = โอกาสติด (รวมแล้วเทียบกัน) · size = ขนาด ซม. ต่ำสุด-สูงสุด · tier ใช้เลือกสีป้าย/ข้อความ
export const FISH = [
  { kind: 'tilapia', name: 'ปลานิล', weight: 34, size: [15, 35], tier: 'common', color: 0x8b9bb4 },
  { kind: 'barb', name: 'ปลาตะเพียน', weight: 26, size: [12, 30], tier: 'common', color: 0xd9c27a },
  { kind: 'catfish', name: 'ปลาดุก', weight: 16, size: [25, 60], tier: 'common', color: 0x5a4636 },
  { kind: 'boot', name: 'รองเท้าบูทเก่า', weight: 8, size: [26, 30], tier: 'junk', color: 0x3e2731 },
  { kind: 'koi', name: 'ปลาคาร์ปทอง', weight: 10, size: [30, 70], tier: 'rare', color: 0xf77622 },
  { kind: 'arowana', name: 'ปลามังกร', weight: 4, size: [50, 95], tier: 'rare', color: 0xe43b44 },
  { kind: 'spirit', name: 'ปลาเทวดาเรืองแสง', weight: 2, size: [40, 80], tier: 'legend', color: 0x2ce8f5 },
];
const TOTAL = FISH.reduce((sum, f) => sum + f.weight, 0);

export const BITE_MIN_MS = 2200; // รอปลากินเบ็ดอย่างน้อย
export const BITE_MAX_MS = 7000;
export const BITE_WINDOW_MS = 900; // ทุ่นจมแล้วต้องกดภายในนี้ (นานกว่านี้ปลาหลุด)
export const CAST_MS = 450; // เหวี่ยงเบ็ดจนทุ่นตกน้ำ (ระหว่างนี้ปลายังไม่กิน)

export function rollFish(rand = Math.random) {
  let r = rand() * TOTAL;
  for (const f of FISH) {
    r -= f.weight;
    if (r < 0) return { kind: f.kind, name: f.name, tier: f.tier, size: Math.round(f.size[0] + rand() * (f.size[1] - f.size[0])) };
  }
  const last = FISH[FISH.length - 1];
  return { kind: last.kind, name: last.name, tier: last.tier, size: last.size[1] };
}

export const biteDelay = (rand = Math.random) => BITE_MIN_MS + rand() * (BITE_MAX_MS - BITE_MIN_MS);

// สถานะ: idle (ไม่ได้ตก) → wait (ทุ่นลอยรอ) → bite (ทุ่นจม ต้องกด) → ได้ปลา/ปลาหลุดกลับไป wait
export const createFishing = () => ({ phase: 'idle', castAt: 0, biteAt: 0, bitAt: 0 });

export function cast(state, now, rand = Math.random) {
  return { phase: 'wait', castAt: now, biteAt: now + CAST_MS + biteDelay(rand), bitAt: 0 };
}

// เดินเวลา: ถึงเวลาปลากิน → bite · กินแล้วไม่กดทัน → หลุด แล้วรอตัวใหม่
// คืน { state, event } · event = 'bite' | 'escape' | null
export function tick(state, now, rand = Math.random) {
  if (state.phase === 'wait' && now >= state.biteAt) return { state: { ...state, phase: 'bite', bitAt: now }, event: 'bite' };
  if (state.phase === 'bite' && now - state.bitAt > BITE_WINDOW_MS) {
    return { state: { ...state, phase: 'wait', biteAt: now + biteDelay(rand), bitAt: 0 }, event: 'escape' };
  }
  return { state, event: null };
}

// กดดึงเบ็ด: ตอนทุ่นจม = ได้ปลา · ก่อนปลากิน = เก็บเบ็ดเปล่า
// คืน { state, fish } · fish = ปลาที่ได้ หรือ null
export function reel(state, now, rand = Math.random) {
  if (state.phase === 'bite' && now - state.bitAt <= BITE_WINDOW_MS) return { state: createFishing(), fish: rollFish(rand) };
  return { state: createFishing(), fish: null };
}

// สมุดสะสมปลา (เก็บในเครื่อง): { kind: { n, best } } · คืนสมุดใหม่ + ได้ชนิดใหม่ไหม + ทำสถิติตัวใหญ่สุดไหม
export function logCatch(book, fish) {
  const prev = book[fish.kind];
  const entry = { n: (prev?.n ?? 0) + 1, best: Math.max(prev?.best ?? 0, fish.size) };
  return { book: { ...book, [fish.kind]: entry }, isNew: !prev, isRecord: Boolean(prev) && fish.size > prev.best };
}
