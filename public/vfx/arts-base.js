// สีกับเส้นจังหวะที่ท่าของทุกอาชีพใช้ร่วมกัน
// c1 = สีเนื้อ, c2 = สีแกนสว่าง, lit = สีไฟที่สาดฉากกับขอบร่างเงา, mark = รอยที่ทิ้งไว้บนพื้น (แต่ละพลังไม่ซ้ำกัน)
// earth = พลังดิน: ใช้หลุมกับหินจริงแทนวงแสง ตัวเลขคือความร้อนในร่องหิน
export const TINT = {
  ink: { c1: [0.03, 0.03, 0.035], c2: [1.5, 1.42, 1.25], lit: [0.1, 0.1, 0.09], mark: 'splat' },
  void: { c1: [0.55, 0.12, 1.5], c2: [1.5, 1.1, 2.0], lit: [0.6, 0.3, 1], mark: 'crack' },
  dawn: { c1: [1.55, 0.46, 0.05], c2: [2.0, 1.55, 0.85], lit: [1, 0.62, 0.25], mark: 'scorch' },
  blood: { c1: [1.35, 0.03, 0.1], c2: [2.0, 0.75, 0.6], lit: [1, 0.1, 0.12], mark: 'splat' },
  volt: { c1: [0.1, 0.5, 1.6], c2: [1.2, 1.7, 2.1], lit: [0.35, 0.65, 1], mark: 'scorch' },
  magma: { c1: [1.7, 0.36, 0.03], c2: [2.0, 1.25, 0.4], lit: [1, 0.42, 0.1], mark: 'crack', earth: 0.9 },
  gale: { c1: [0.08, 1.15, 0.55], c2: [1.7, 1.55, 0.7], lit: [0.35, 1, 0.6], mark: 'gust' },
  pink: { c1: [1.5, 0.26, 0.72], c2: [2.0, 1.25, 1.6], lit: [1, 0.45, 0.75], mark: 'gust' },
  gold: { c1: [1.4, 0.62, 0.1], c2: [2.0, 1.5, 0.8], lit: [1, 0.7, 0.3], mark: 'astral' },
};
// หินล้วน: ก้นร่องร้อนนิดเดียว ไม่ใช่ลาวา
export const STONE = { c1: [0.5, 0.11, 0.02], c2: [0.55, 0.22, 0.06], lit: [0.95, 0.62, 0.38], mark: 'crack', earth: 0.12 };
export const DUST = { c1: [0.36, 0.33, 0.3], c2: [0, 0, 0] };
export const ASH = { c1: [0.09, 0.08, 0.08], c2: [0, 0, 0] };
export const EMBER = { c1: [1.8, 0.6, 0.1], c2: [2, 1.3, 0.6] };
export const TAU = Math.PI * 2;
export const out = (k) => 1 - (1 - k) ** 3;
export const pop = (k) => 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2;
export const inn = (from, to, k) => Math.min(1, Math.max(0, (k - from) / (to - from)));
export const down = (k) => 1 - k;
// โผล่ไว ค้าง แล้วจางช่วงท้าย
export const hang = (n) => (k) => Math.min(1, k * 8) * Math.min(1, (1 - k) * n);
export const around = (r, a, y = 0) => [Math.cos(a) * r, y, Math.sin(a) * r];
