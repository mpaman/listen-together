// ผังดาดฟ้ากลางเมือง: พื้นรับเท้า ของที่ชน ที่นั่ง และจุดเกิด (pure ไม่แตะ THREE/DOM)
// ภาพ (roof-world.js) ฟิสิกส์ (lounge.js) และเซิร์ฟเวอร์ใช้ตัวเลขชุดนี้ชุดเดียว ของที่เห็นกับที่ชนจึงตรงกัน
// จอหนังอยู่พิกัดเดียวกับจอเวทีของลานเดิม (z -6.24) MV จึงวางทับได้โดยไม่ต้องคำนวณใหม่
import { BEANBAG_TOP, HIP } from './lounge-terrain.js';

export const ROOF = { x0: -11, x1: 11, z0: -8.4, z1: 7.8 };
export const DECK = { x0: -5.8, x1: 5.8, z0: -4.7, z1: 4.2, h: 0.16 };
const EDGE = 0.5; // กันตัวจมในขอบปูน
const PALLET_TOP = 0.4;
const SLAT_TOP = 0.42;

export const RUG = { x: 0, z: 1, r: 2.7 };
export const RECORD = { x: 0, z: -3.1, r: 1 };
export const TABLE = { x: 0, z: 1, r: 0.52 };
export const CAT = { x: 1.75, z: -3.15, ry: 0.15 };
export const PERGOLA = { x: 4, front: -6.42, back: -7.7, top: 3.3 };
export const SPEAKERS = [{ x: -3.05, z: -6.05, ry: 0.2 }, { x: 3.05, z: -6.05, ry: -0.2 }];
export const SOFAS = [{ x: -4.2, z: 0.5, ry: 1.42, tone: 0 }, { x: 4.2, z: 0.3, ry: -1.42, tone: 1 }];
export const BEANBAGS = [{ x: -1.75, z: 3, ry: 2.8, tone: 0 }, { x: 1.75, z: 3.05, ry: -2.8, tone: 1 }];
export const BENCH = { x: 7.4, z: 6.3, ry: 0 }; // หันหน้าออกเมือง
export const HOUSE = { x: -8.75, z: -6, w: 3.9, d: 3.9, h: 3.2 };
export const COOLERS = [{ x: -10.15, z: -1.4 }, { x: -10.15, z: 0.6 }];
export const LINE = { x: 8.3, z: -3.6, ry: -0.5, half: 2 };
export const BEDS = [{ x: 9.3, z: 2.6, w: 2.4, d: 1 }, { x: -8.4, z: 6.4, w: 3.4, d: 1 }];
export const TREE = { x: 9.5, z: -7, w: 1.6 };
export const POLES = [{ x: -6.3, z: 4.9 }, { x: 6.3, z: 4.9 }];
export const SCOPE = { x: 4.9, z: 6.75, ry: 0.5 }; // กล้องดูดาว
export const CRATE = { x: -2, z: -3.7, ry: 0.35 }; // ลังแผ่นเสียง
// [x, z, รัศมีปาก, สีกระถาง, สีใบ, ความสูงพุ่ม]
export const POTS = [
  [-5.75, -6.3, 0.38, 0xb8694a, 0x5f8048, 1.7], [6.1, -7.4, 0.42, 0xe3ded6, 0x6d8a4a, 1.6], [-7.1, 3.9, 0.34, 0x4f6f78, 0x7a9450, 1.2],
  [-6.95, 4.75, 0.25, 0xb8694a, 0x8a9a55, 1], [7.4, 4.1, 0.38, 0xe0b368, 0x5f8048, 1.3], [10.1, 0.4, 0.36, 0xb8694a, 0x6d8a4a, 1.6],
  [-9.9, 3.4, 0.4, 0xe3ded6, 0x5f8048, 1.6], [2.9, 6.9, 0.32, 0x4f6f78, 0x6d8a4a, 1.3], [-3.2, 6.95, 0.36, 0xb8694a, 0x7a9450, 1.4],
];

const at = (o, u, w) => ({ x: o.x + Math.cos(o.ry) * u + Math.sin(o.ry) * w, z: o.z - Math.sin(o.ry) * u + Math.cos(o.ry) * w });
const box = (o, hx, hz, y1) => ({ box: true, x: o.x, z: o.z, hx, hz, y0: -1, y1 });
const disc = (o, r, y1) => ({ box: false, x: o.x, z: o.z, r, y0: -1, y1 });
export const BLOCKS = [
  ...[-1, 1].flatMap((s) => [PERGOLA.front, PERGOLA.back].map((z) => disc({ x: s * PERGOLA.x, z }, 0.14, 3.4))),
  box({ x: 0, z: -6.42 }, 2.4, 0.16, 3.1),
  ...SPEAKERS.map((s) => disc(s, 0.45, 1.5)),
  disc(RECORD, RECORD.r + 0.1, DECK.h + 0.24),
  disc(TABLE, TABLE.r - 0.08, DECK.h + 0.5),
  disc(SCOPE, 0.4, 1.7),
  disc(CRATE, 0.36, DECK.h + 0.5),
  disc(CAT, 0.28, DECK.h + 0.7),
  ...SOFAS.flatMap((s) => [-0.95, -0.32, 0.32, 0.95].map((u) => disc(at(s, u, 0), 0.44, DECK.h + 0.85))),
  ...BEANBAGS.map((b) => disc(b, 0.45, DECK.h + 0.7)),
  ...[-0.6, 0, 0.6].map((u) => disc(at(BENCH, u, 0), 0.26, 0.85)),
  box(HOUSE, HOUSE.w / 2, HOUSE.d / 2, HOUSE.h),
  ...COOLERS.map((c) => box(c, 0.32, 0.66, 1.05)),
  ...[-2, -1, 0, 1, 2].map((u) => disc(at(LINE, u, 0), 0.3, 2.9)),
  ...BEDS.map((b) => box(b, b.w / 2, b.d / 2, 0.95)),
  box(TREE, TREE.w / 2, TREE.w / 2, 3.4),
  ...POLES.map((p) => disc(p, 0.12, 3.5)),
  ...POTS.map(([x, z, r]) => disc({ x, z }, r, 1.4)),
];

// ของทรงกล่องที่กล้องห้ามเข้าไปอยู่ข้างใน (สูงกว่าของแล้วข้ามไปได้)
export const ROOF_CAMERA = { ...ROOF, walls: BLOCKS.filter((b) => b.box) };

const seat = (kind, o, top, y, more) => ({ kind, x: o.x, z: o.z, ry: o.ry, y, h: top + HIP, ...more });
export const ROOF_SEATS = [
  ...SOFAS.flatMap((s) => [-0.62, 0.62].map((u) => seat('sofa', { ...at(s, u, -0.08), ry: s.ry }, PALLET_TOP, DECK.h))),
  ...BEANBAGS.map((b) => seat('beanbag', b, BEANBAG_TOP, DECK.h)),
  ...[-0.5, 0.5].map((u) => seat('bench', { ...at(BENCH, u, 0.04), ry: BENCH.ry }, SLAT_TOP, 0)),
];

const onDeck = (x, z) => x >= DECK.x0 && x <= DECK.x1 && z >= DECK.z0 && z <= DECK.z1;
const groundAt = (x, z) => (onDeck(x, z) ? DECK.h : 0);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
// รูปแบบเดียวกับพื้นลานเดิม lounge.js จึงสลับแมพได้โดยไม่ต้องรู้ว่าอยู่แมพไหน · push เติมที่นั่นเพราะใช้ตัวผลักร่วมกัน
export const roofLand = {
  groundAt,
  supportAt: groundAt,
  clampX: (x) => clamp(x, ROOF.x0 + EDGE, ROOF.x1 - EDGE),
  clampZ: (z) => clamp(z, ROOF.z0 + EDGE, ROOF.z1 - EDGE),
  blockedAt: (x, z, y, step) => groundAt(x, z) > y + step,
  dust: 0xd9c8b0,
};

// จุดเกิด: แถวหน้าชานไม้ หันหาจอ
export const roofSpawn = (rand) => ({ x: (rand() - 0.5) * 4.4, y: 0, z: 4.5 + rand() * 0.8, ry: Math.PI });
