import { GEAR_COLOR_KEYS, GEAR_SLOTS } from './gear-slots.js';
// ชุดตอนประลอง: ใส่ชุดเต็มของอาชีพเสมอ · อาชีพซ้ำกันได้คนละสีเพื่อแยกฝั่งออก
// ทุกเครื่องคิดเองจากเลขแมตช์ ผลจึงตรงกันโดยไม่ต้องส่งข้อมูลเพิ่ม และเปลี่ยนอาชีพในโหมดซ้อมแล้วคิดใหม่ได้ทันที

// แต่ละคนได้สีคนละกลุ่ม (เลขสีตาม COLOR_NAMES) สีใกล้กันอย่างแดงกับส้มจึงไม่มาเจอกันเอง
export const TINT_GROUPS = [[1, 7], [2, 6], [3, 9], [4], [5, 10]];

function randomFrom(seed) {
  let a = (Math.imul(seed + 1, 0x9e3779b1) ^ 0x5bd1e995) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// คืน Map id → เลขสี · 0 = สีเดิมของอาชีพ (ไม่มีใครซ้ำ)
export function arenaTints(matchId, fighters) {
  const rand = randomFrom(Number(matchId) || 0);
  const groups = TINT_GROUPS.map((g) => [g, rand()]).sort((a, b) => a[1] - b[1]).map(([g]) => g[Math.floor(rand() * g.length)]);
  const kindOf = (f) => f.cls ?? f.weapon;
  return new Map(fighters.map((f, i) => {
    const twin = fighters.some((other) => other !== f && kindOf(other) === kindOf(f));
    return [f.id, twin ? groups[i % groups.length] : 0];
  }));
}

// หน้า ผิว แว่น และปีกยังเป็นของเจ้าตัว เปลี่ยนเฉพาะเครื่องแต่งกาย
export function arenaLook(look, cls, tint = 0) {
  const next = { ...look, cls, hat: 0, back: 0 };
  for (const slot of GEAR_SLOTS) delete next[slot];
  for (const key of Object.values(GEAR_COLOR_KEYS)) next[key] = tint;
  return next;
}
