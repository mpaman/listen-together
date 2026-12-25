// สีกับเส้นจังหวะที่ท่าของทุกอาชีพใช้ร่วมกัน
// c1 = สีเนื้อ, c2 = สีแกนสว่าง, lit = สีไฟที่สาดฉากกับขอบร่างเงา
export const TINT = {
  void: { c1: [0.55, 0.12, 1.5], c2: [1.5, 1.1, 2.0], lit: [0.6, 0.3, 1] },
  dawn: { c1: [1.55, 0.46, 0.05], c2: [2.0, 1.55, 0.85], lit: [1, 0.62, 0.25] },
  blood: { c1: [1.35, 0.03, 0.1], c2: [2.0, 0.75, 0.6], lit: [1, 0.1, 0.12] },
  volt: { c1: [0.1, 0.5, 1.6], c2: [1.2, 1.7, 2.1], lit: [0.35, 0.65, 1] },
  magma: { c1: [1.7, 0.36, 0.03], c2: [2.0, 1.25, 0.4], lit: [1, 0.42, 0.1] },
  gale: { c1: [0.08, 1.15, 0.55], c2: [1.7, 1.55, 0.7], lit: [0.35, 1, 0.6] },
  gold: { c1: [1.4, 0.62, 0.1], c2: [2.0, 1.5, 0.8], lit: [1, 0.7, 0.3] },
};
export const EMBER = { c1: [1.8, 0.6, 0.1], c2: [2, 1.3, 0.6] };
export const TAU = Math.PI * 2;
export const out = (k) => 1 - (1 - k) ** 3;
export const pop = (k) => 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2;
export const inn = (from, to, k) => Math.min(1, Math.max(0, (k - from) / (to - from)));
export const down = (k) => 1 - k;
// โผล่ไว ค้าง แล้วจางช่วงท้าย
export const hang = (n) => (k) => Math.min(1, k * 8) * Math.min(1, (1 - k) * n);
export const around = (r, a, y = 0) => [Math.cos(a) * r, y, Math.sin(a) * r];
