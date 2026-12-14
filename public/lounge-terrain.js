// ความสูงพื้นของลาน 2 ชั้น:
//   1) ผิวดินลาดต่อเนื่อง (ภูเขา/เนิน/ลอน) เก็บเป็นตารางทุก GRID_RES เมตร · ความสูงระหว่างจุดคิดจากสามเหลี่ยมเดียวกับที่วาด
//      → เท้าแนบพื้นพอดี ไม่จม/ไม่ลอย (เดิมเป็นขั้นบันได voxel ทั้งแมพ ดูเรียบเป็นแผ่นสีเดียว · เปลี่ยน 11-29)
//   2) หน้าผา (ที่ราบสูงทรายแดง/บันได/เสากระโดด) ยังเป็นขั้นละ LEVEL ขอบตั้งฉาก เพราะออกแบบให้ต้องกระโดดขึ้น
// คิดจากสูตรคงที่ (hash ของพิกัด ไม่ใช่สุ่มตามลำดับ) → ทุกเครื่องได้ภูเขาหน้าตาเดียวกันและชนตรงกัน
// แยกจาก lounge-world.js เพราะไม่ต้องใช้ three → เทสใน Node ได้ (test/lounge-terrain.test.js)
// ขนาดลานต้องตรงกับ server/avatar.js (ROOM_HALF_*) · เวที/สระต้องตรงกับ server/items.js (NO_SPAWN)

export const HALF_X = 30;
export const HALF_Z = 23; // ขยายจาก 24×18 (Man 11-30: ลานใหญ่ขึ้นอีกนิด)
export const STAGE = { x0: -8, x1: 8, z0: -7, z1: 5 };
export const POND = { x0: 11, x1: 19, z0: 6, z1: 12 };
export const LEVEL = 0.5; // สูง 1 ขั้นของหน้าผา (เมตร)
export const STEP_UP = 0.55; // เดินขึ้นหน้าผาได้เองแค่ 1 ขั้น · สูงกว่านี้ต้องกระโดด
export const MAX_LEVEL = 10;
export const BODY_RADIUS = 0.28;

export const inRect = (x, z, r, pad = 0) => x >= r.x0 - pad && x <= r.x1 + pad && z >= r.z0 - pad && z <= r.z1 + pad;

// ---------- มุมนั่งเล่น (Man 11-30: ธีมฟังเพลงสบายๆ) ----------
// วาดใน lounge-chill.js · อยู่ตรงนี้เพราะต้องแบน + server/เทสใช้ตำแหน่งเดียวกัน (server/items.js NO_SPAWN, avatar.js SEAT_COUNT)
export const CAMP = { x: -18, z: -3, r: 4.6, dirt: 3.3 }; // มุมกองไฟ ทิศตะวันตก
export const PLAZA = { x: 0, z: 9, r: 2.4 }; // ลานแผ่นเสียงตรงทางแยก
export const GROVE = { // ใต้ต้นซากุระ ทิศตะวันออก
  x: 18, z: -3.5, r: 5.2,
  tree: { x: 18.4, z: -5.4 },
  rug: { x: 16.6, z: -2.2, r: 2.1 },
  cushions: [0.4, 1.9, 3.5, 5.0].map((a) => ({ x: 16.6 + Math.cos(a) * 1.35, z: -2.2 + Math.sin(a) * 1.35 })),
};
export const HAMMOCK = { post: { x: 22.2, z: -3.4 } };
const face = (x, z, to) => Math.atan2(to.x - x, to.z - z);
// ม้านั่งซุง 3 ตัวล้อมกองไฟ (เว้นฝั่งตะวันออกเป็นทางเข้า) · ry = หันหน้าเข้าหาไฟ
export const LOGS = [Math.PI / 2, Math.PI, -Math.PI / 2].map((a) => {
  const x = CAMP.x + Math.cos(a) * 2.3;
  const z = CAMP.z + Math.sin(a) * 2.3;
  return { x, z, ry: face(x, z, CAMP) };
});
// ที่นั่งเพิ่มจาก 8 ที่บนเวที: ซุงตัวละ 2 · หมอน 4 · เปล 1
export const CHILL_SEATS = [
  ...LOGS.flatMap((l) => [-0.55, 0.55].map((s) => ({ x: l.x + Math.cos(l.ry) * s, z: l.z - Math.sin(l.ry) * s, ry: l.ry, h: 0.46 }))),
  ...GROVE.cushions.map((c) => ({ ...c, ry: face(c.x, c.z, GROVE.rug), h: 0.24 })),
  { x: (GROVE.tree.x + HAMMOCK.post.x) / 2, z: (GROVE.tree.z + HAMMOCK.post.z) / 2, ry: face(0, 0, { x: -2, z: 3.8 }), h: 0.5 },
];

// ระยะถึงขอบทางเดิน (ติดลบ = อยู่บนทาง): ทางหลักเหนือ-ใต้ · ทางขวาง · ทางข้างเวทีไปกองไฟ/ต้นซากุระ · ลานดินรอบกองไฟ
export function pathDist(x, z) {
  const main = Math.max(Math.abs(x) - 1.2, STAGE.z1 - z);
  const cross = Math.abs(x) < HALF_X ? Math.abs(z - 9) - 1.2 : Infinity;
  const side = Math.max(Math.abs(z + 3.2) - 0.9, STAGE.x1 - Math.abs(x), Math.abs(x) - 15);
  const camp = Math.hypot(x - CAMP.x, z - CAMP.z) - CAMP.dirt;
  return Math.min(main, cross, side, camp);
}
export const onPath = (x, z) => pathDist(x, z) <= 0;

// ---------- สระตกปลา (Man 11-29 รอบ 29: สระเหลี่ยมดูไม่สวย → ขอบโค้งธรรมชาติ + สะพานไม้ยื่นลงน้ำ) ----------
// รูปสระ = วงรีกึ่งเหลี่ยม (superellipse) + ขอบหยักเบาๆ ตามมุม · ทั้งหมดอยู่ในกรอบ POND (ของเกิด/ทางเรียบใช้กรอบเดิม)
export const POND_SHAPE = { x: 15, z: 9, a: 3.6, b: 2.65, n: 2.4 };
// สะพานไม้ต่อจากทางเดินเส้นขวาง (z = 9) ยื่นลงสระจากฝั่งตะวันตก · ยืนปลายสะพาน = จุดตกปลาหลัก
export const PIER = { x0: 10.2, x1: 13.4, z0: 8.4, z1: 9.6 };
const wobble = (th) => 1 + 0.07 * Math.sin(3 * th + 0.8) + 0.04 * Math.sin(5 * th + 2.1);

// "ระยะ" จากกลางสระแบบเทียบขอบ: < 1 = ในสระ · 1 = ขอบ · > 1 = นอก
// ขยาย (x, z) ออกจากจุดกลาง k เท่า → ค่านี้คูณ k พอดี (ใช้ดันตัวละครออกจากน้ำตามแนวรัศมีได้แม่น)
export function pondRho(x, z) {
  const { a, b, n } = POND_SHAPE;
  const dx = (x - POND_SHAPE.x) / a;
  const dz = (z - POND_SHAPE.z) / b;
  return (Math.abs(dx) ** n + Math.abs(dz) ** n) ** (1 / n) / wobble(Math.atan2(dz, dx));
}
export const inPond = (x, z) => pondRho(x, z) < 1;

// จุดบนขอบสระที่มุม th (ใช้วางหิน/กก) · scale < 1 = ถอยเข้าในน้ำ
export function pondEdge(th, scale = 1) {
  const { a, b, n } = POND_SHAPE;
  const c = Math.cos(th);
  const s = Math.sin(th);
  // รัศมีของ superellipse ตามมุม แล้วคูณขอบหยัก
  const r = (Math.abs(c / a) ** n + Math.abs(s / b) ** n) ** (-1 / n) * wobble(Math.atan2(s / b, c / a)) * scale;
  return { x: POND_SHAPE.x + c * r, z: POND_SHAPE.z + s * r };
}

// ดันตัวละครออกจากน้ำ: บนสะพาน = ห้ามตกข้าง/เลยปลาย · นอกนั้นดันออกตามแนวรัศมีจนพ้นขอบ + รัศมีตัว
export function pushOutOfPond(x, z, r = BODY_RADIUS) {
  if (inRect(x, z, PIER)) return [Math.min(x, PIER.x1 - r), Math.min(PIER.z1 - r, Math.max(PIER.z0 + r, z))];
  const rho = pondRho(x, z);
  const edge = 1 + r / POND_SHAPE.b;
  if (rho >= edge) return [x, z];
  const k = edge / Math.max(rho, 1e-3);
  return [POND_SHAPE.x + (x - POND_SHAPE.x) * k, POND_SHAPE.z + (z - POND_SHAPE.z) * k];
}

// ยืนตรงนี้ตกปลาได้ไหม: ปลายสะพาน หรือริมน้ำ (ห่างขอบไม่เกินราวครึ่งเมตร)
export function fishingSpot(x, z) {
  if (inRect(x, z, PIER)) return x >= PIER.x1 - 1.2;
  const rho = pondRho(x, z);
  return rho >= 1 && rho <= 1.32;
}

// ---------- noise แบบคงที่ ----------
export function hash2(ix, iz) {
  let h = Math.imul(ix | 0, 374761393) ^ Math.imul(iz | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const smooth = (t) => t * t * (3 - 2 * t);
// value noise 0..1 ที่ค่อยๆ เปลี่ยน (scale = ขนาดเนิน เป็นจำนวนช่อง)
export function noise2(x, z, scale, salt = 0) {
  const gx = x / scale;
  const gz = z / scale;
  const x0 = Math.floor(gx);
  const z0 = Math.floor(gz);
  const fx = smooth(gx - x0);
  const fz = smooth(gz - z0);
  const v = (i, j) => hash2(x0 + i + salt * 131, z0 + j - salt * 71);
  const top = v(0, 0) + (v(1, 0) - v(0, 0)) * fx;
  const bottom = v(0, 1) + (v(1, 1) - v(0, 1)) * fx;
  return top + (bottom - top) * fz;
}

// ---------- จุดเด่นของแมพ ----------
// ภูเขา/เนินเป็นโดมลาดวงรี (ตีนเนินแผ่กว้างกว่ารัศมี 30%) + ผิวขรุขระด้วย noise · เดินขึ้นได้ ไม่ต้องกระโดด
const HILLS = [
  { x: -22, z: -16, rx: 8, rz: 6.5, peak: 9, kind: 'mountain' }, // ภูเขาหิมะ มุมซ้ายบน
  { x: -21, z: 16.5, rx: 6.5, rz: 5, peak: 4, kind: 'hill' }, // เนินซ้ายล่าง (ทางเดินผ่ากลางเป็นหุบ)
  { x: -10, z: 18.5, rx: 4.5, rz: 3.5, peak: 3, kind: 'hill' },
  { x: 26.5, z: 4, rx: 3.5, rz: 5, peak: 3, kind: 'hill' }, // เนินขวาข้างสระ
];
// ที่ราบสูงทรายแดง (mesa) มุมขวาบน + บันไดขึ้นทางซ้าย
const MESA = { x0: 17, x1: 27, z0: -21, z1: -13, level: 6 };
const MESA_STAIRS = { x0: 11, x1: 17, z0: -17, z1: -15 }; // ขึ้นทีละขั้นตามแกน x
// เสากระโดด (parkour) มุมล่าง: ต้องกระโดดข้ามช่องว่างไล่ขึ้นไปจนถึงหอชมวิว
// [ช่อง x, ช่อง z, ขั้น]
export const SKY_ROUTE = [
  [3, 16, 1], [5, 16, 2], [7, 16, 3], [9, 17, 4], [11, 15, 5],
  [9, 13, 6], [7, 14, 7], [5, 12, 8], [4, 14, 9], [2, 12, 10],
];
export const PILLARS = [
  ...SKY_ROUTE, [1, 12, 10], [2, 13, 10], [1, 13, 10],
];
const PILLAR_MAP = new Map(PILLARS.map(([x, z, l]) => [`${x},${z}`, l]));
export const PARKOUR = { x0: -0.5, x1: 12.5, z0: 8, z1: 18.5 };

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const rectDist = (x, z, r, pad) => Math.hypot(Math.max(r.x0 - pad - x, 0, x - r.x1 - pad), Math.max(r.z0 - pad - z, 0, z - r.z1 - pad));

// ---------- ชั้นหน้าผา (ขั้นละ LEVEL) ----------
function mesaLevel(cx, cz) {
  if (inRect(cx, cz, MESA)) {
    // ขอบกร่อนนิดๆ ไม่ให้เป็นกล่องเหลี่ยมเป๊ะ
    const edge = Math.min(cx - MESA.x0, MESA.x1 - cx, cz - MESA.z0, MESA.z1 - cz);
    return edge < 1 && noise2(cx, cz, 1.5, 9) < 0.35 ? MESA.level - 1 : MESA.level;
  }
  if (inRect(cx, cz, MESA_STAIRS)) return Math.max(1, Math.min(MESA.level, Math.floor(cx - MESA_STAIRS.x0) + 1));
  return 0;
}

// หน้าผาของช่อง (ix, iz): { level, kind } · level 0 = ไม่มีหน้าผา ใช้ผิวดินลาด
export function cliffAt(ix, iz) {
  const pillar = PILLAR_MAP.get(`${ix},${iz}`);
  if (pillar !== undefined) return { level: pillar, kind: 'pillar' };
  const mesa = mesaLevel(ix + 0.5, iz + 0.5);
  return mesa ? { level: mesa, kind: 'mesa' } : { level: 0, kind: null };
}
const cliffHeight = (x, z) => cliffAt(Math.floor(x), Math.floor(z)).level * LEVEL;

// ---------- ชั้นผิวดินลาด ----------
// โซนที่ต้องแบน: เวที (ที่นั่ง/ฟลอร์/จอ) · สระ+ขอบหิน · ทางเดิน · ลานเสากระโดด (ช่องว่างระหว่างเสา) · ขอบรั้ว
// คืน 1 = แบนสนิท · ห่างออกมาค่อยๆ ลดเป็น 0 ภายใน FLAT_FADE เมตร → เนินลาดลงไปหาโซนแบนเอง ไม่เป็นขั้น
const FLAT_FADE = 2.5;
const circleDist = (x, z, c) => Math.max(0, Math.hypot(x - c.x, z - c.z) - c.r - 0.4);
function flatMask(x, z) {
  const pathMain = Math.hypot(Math.max(0, Math.abs(x) - 1.2), Math.max(0, STAGE.z1 - z));
  const pathCross = Math.max(0, Math.abs(z - 9) - 1.2);
  const fence = Math.min(Math.max(0, HALF_X - 1.5 - Math.abs(x)), Math.max(0, HALF_Z - 1.5 - Math.abs(z)));
  const d = Math.min(
    rectDist(x, z, STAGE, 1.5), rectDist(x, z, POND, 1.2), rectDist(x, z, PARKOUR, 0.5), pathMain, pathCross, fence,
    Math.max(0, pathDist(x, z)), circleDist(x, z, CAMP), circleDist(x, z, GROVE), circleDist(x, z, PLAZA),
  );
  return 1 - smooth(clamp01(d / FLAT_FADE));
}

// ความสูงแต่ละส่วน (เมตร) ก่อนรวม → ใช้ทั้งคิดความสูงและบอกชนิดพื้น (ภูเขา/เนิน/ลาดหลังเวที)
function parts(x, z) {
  let hill = 0;
  let hillKind = 'hill';
  for (const h of HILLS) {
    const d = Math.hypot((x - h.x) / h.rx, (z - h.z) / h.rz) / 1.3;
    if (d >= 1) continue;
    const t = 1 - d;
    const dome = h.peak * LEVEL * smooth(Math.min(1, t * 1.25));
    const rough = ((noise2(x, z, 3, 3) - 0.5) * 0.9 + (noise2(x, z, 1.2, 4) - 0.5) * 0.3) * t;
    if (dome + rough > hill) {
      hill = dome + rough;
      hillKind = h.kind;
    }
  }
  // ลาดหลังเวทีไล่สูงขึ้นไปทางเหนือ (ไม่บังจอ เพราะอยู่หลังกำแพงเวที)
  const rz = clamp01((-11 - z) / 10);
  const rx = clamp01((11.5 - Math.abs(x)) / 3);
  const ridge = 3 * smooth(rz) * smooth(rx) + (noise2(x, z, 2.5, 6) - 0.5) * 0.5 * rz * rx;
  // ลอนเตี้ยทั่วลาน: หย่อมนูน (noise ใหญ่) + ผิวขรุขระละเอียด → พื้นไม่เป็นโต๊ะเรียบ
  const base = Math.max(0, noise2(x, z, 6, 1) - 0.4) * 1.5 + noise2(x, z, 2, 7) * 0.14;
  return { hill, hillKind, ridge, base };
}

function rawHeight(x, z) {
  const { hill, ridge, base } = parts(x, z);
  const h = (Math.max(hill, ridge) + base) * (1 - flatMask(x, z));
  return Math.min(MAX_LEVEL * LEVEL, Math.max(0, h));
}

// ---------- ตาราง (คิดครั้งเดียวตอนโหลด) ----------
// เลยรั้วออกไป 3 ม. ให้พื้นที่วาดลาดลงไปหาทุ่งหญ้านอกรั้วได้ (lounge-ground.js)
export const GRID_RES = 0.5;
export const GRID = { x0: -HALF_X - 3, z0: -HALF_Z - 3, nx: (HALF_X + 3) * 4 + 1, nz: (HALF_Z + 3) * 4 + 1 };
const heights = new Float32Array(GRID.nx * GRID.nz);
for (let i = 0; i < GRID.nx; i += 1) {
  for (let j = 0; j < GRID.nz; j += 1) heights[i * GRID.nz + j] = rawHeight(GRID.x0 + i * GRID_RES, GRID.z0 + j * GRID_RES);
}
// ความสูงจุดตาราง (i, j) · นอกตาราง = 0
export function gridHeight(i, j) {
  if (i < 0 || j < 0 || i >= GRID.nx || j >= GRID.nz) return 0;
  return heights[i * GRID.nz + j];
}

// ผิวดินลาด ณ (x, z): สามเหลี่ยมเดียวกับ mesh (แบ่งสี่เหลี่ยมตามแนวทแยง a→d) → ตรงกับที่วาดเป๊ะ
export function slopeAt(x, z) {
  const gx = (x - GRID.x0) / GRID_RES;
  const gz = (z - GRID.z0) / GRID_RES;
  const i = Math.floor(gx);
  const j = Math.floor(gz);
  const fx = gx - i;
  const fz = gz - j;
  const a = gridHeight(i, j);
  const b = gridHeight(i + 1, j);
  const c = gridHeight(i, j + 1);
  const d = gridHeight(i + 1, j + 1);
  return fx >= fz ? a + (b - a) * fx + (d - b) * fz : a + (c - a) * fz + (d - c) * fx;
}

// ข้อมูลช่อง (ix, iz) แบบเดิม (ไว้เลือกสี/ฝุ่น/ปลูกต้นไม้): level = ความสูงกลางช่องปัดเป็นขั้น
export function cellAt(ix, iz) {
  const cliff = cliffAt(ix, iz);
  const cx = ix + 0.5;
  const cz = iz + 0.5;
  const h = slopeAt(cx, cz);
  if (cliff.level) return { level: Math.max(cliff.level, Math.round(h / LEVEL)), kind: cliff.kind };
  const level = Math.round(h / LEVEL);
  if (level === 0) return { level, kind: 'ground' };
  const { hill, hillKind, ridge } = parts(cx, cz);
  return { level, kind: hill >= ridge ? hillKind : 'ridge' };
}

export const eachCell = (fn) => {
  for (let ix = -HALF_X - 1; ix < HALF_X + 1; ix += 1) {
    for (let iz = -HALF_Z - 1; iz < HALF_Z + 1; iz += 1) {
      const { level, kind } = cellAt(ix, iz);
      fn(ix, iz, level, kind);
    }
  }
};

// ความสูงผิวพื้น (เมตร) ตรงจุด (x, z) = ผิวดินลาด หรือหน้าผาถ้าสูงกว่า
export const groundAt = (x, z) => Math.max(slopeAt(x, z), cliffHeight(x, z));

// พื้นที่รองรับตัวละคร: ผิวดินลาดใต้กลางตัว · หน้าผาใช้ช่องที่สูงที่สุดใต้รอยเท้า → ยืนริมหน้าผาได้ไม่ร่วง
// (ผิวลาดไม่ใช้มุมรอยเท้า ไม่งั้นยืนบนเนินแล้วตัวลอยเหนือพื้นฝั่งลาดลง)
export function supportAt(x, z, r = BODY_RADIUS) {
  return Math.max(
    slopeAt(x, z),
    cliffHeight(x - r, z - r), cliffHeight(x + r, z - r), cliffHeight(x - r, z + r), cliffHeight(x + r, z + r),
  );
}

// ตำแหน่งนี้มีผนังสูงเกินกว่าจะก้าวขึ้นจากความสูง y ไหม
// step = ก้าวขึ้นได้เองเท่าไหร่ · ลอยกลางอากาศใช้ AIR_STEP (ต้องลอยพ้นขอบจริงๆ ถึงจะขึ้นไปยืนได้)
export const AIR_STEP = 0.05;
export const blockedAt = (x, z, y, step = STEP_UP) => supportAt(x, z) > y + step;
