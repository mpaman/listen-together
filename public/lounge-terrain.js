export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function hash(ix, iz) { let h = Math.imul(ix | 0, 374761393) ^ Math.imul(iz | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
export function noise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y), s = (t) => t * t * (3 - 2 * t), fx = s(x - ix), fy = s(y - iy);
  const a = hash(ix, iy) * (1 - fx) + hash(ix + 1, iy) * fx, b = hash(ix, iy + 1) * (1 - fx) + hash(ix + 1, iy + 1) * fx;
  return a * (1 - fy) + b * fy;
}
export const fbm = (x, y) => noise(x, y) * 0.55 + noise(x * 2.1 + 7, y * 2.1) * 0.3 + noise(x * 4.3, y * 4.3 + 3) * 0.15;
export const ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;
export function polyDist(pts, x, z) {
  let best = 1e9;
  for (let i = 0; i < pts.length - 1; i += 1) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], dx = bx - ax, dz = bz - az;
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, (x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2);
  }
  return Math.sqrt(best);
}

// ใช้ Catmull-Rom แบบ centripetal เหมือนเส้นในฉาก โดยไม่โหลดตัววาดบน server
function curve2(points) {
  const n = points.length * 10;
  const gap = (a, b) => Math.sqrt(Math.hypot(a[0] - b[0], a[1] - b[1]));
  const extend = (a, b) => a.map((x, j) => 2 * x - b[j]);
  return Array.from({ length: n + 1 }, (_, k) => {
    const t = k / n * (points.length - 1), i = Math.min(Math.floor(t), points.length - 2), u = t - i;
    const a = points[i], b = points[i + 1], prev = points[i - 1] ?? extend(a, b), next = points[i + 2] ?? extend(b, a);
    const l = gap(prev, a), m = gap(a, b), r = gap(b, next);
    return a.map((x, j) => {
      const d = b[j] - x;
      const v = m * ((x - prev[j]) / l - (b[j] - prev[j]) / (l + m)) + d;
      const w = m * ((next[j] - b[j]) / r - (next[j] - x) / (m + r)) + d;
      return x + u * (v + u * (3 * d - 2 * v - w + u * (v + w - 2 * d)));
    });
  });
}
export const TABLE = { x: -7.5, z: 15.5, r: 4.5 };
// 84 × 66 ม. = พื้นที่ 2 เท่าของแมพเดิม 60 × 46 ม.
export const HALF_X = 42, HALF_Z = 33;
export const SWIM = 0.85; // น้ำลึกเกินอกตัวลอย · ลำธารลึก 0.6 ม. จึงยังเดินลุยได้เหมือนเดิม
export const WATER_Y = -0.45; // ผิวน้ำระดับเดียวทั้งแมพ: ลำธาร อ่าว ทะเล
export const STAGE = { x0: -8, x1: 8, z0: -7, z1: 5 }; // เวทีอยู่ที่เดิม
// ---------- ลานเวที: ที่นั่งไล่ระดับรูปพัด ทุกที่หันหาจุดเดียวกันหน้าจอ ----------
// ใกล้เวที = ฟลอร์เต้น · ถัดมาโซฟากับบีนแบ็ก · ม้านั่งโค้งสองแถว แถวหลังยกพื้นให้มองข้ามหัวแถวหน้า · ทางเดินกลางกว้าง 4 ม.
export const FAN = { x: 0, z: -5, edge: 12.7, open: 46 * Math.PI / 180 };
export const RISER = { r0: 11.2, r1: 12.55, a0: 14 * Math.PI / 180, a1: 45 * Math.PI / 180, h: 0.3 };
export const BENCHES = [{ r: 10.2, a0: 17.5, a1: 42, y: 0, seats: [20.5, 26.6, 32.7, 38.8] }, { r: 11.95, a0: 16, a1: 43, y: RISER.h, seats: [19, 26, 33, 40] }];
export const PLATFORM = { hx: 5.2, z0: -7.1, z1: -3.9, bow: 0.8, h: 0.3 }; // พื้นเวที ขอบหน้าโค้งออกหาคนดู
export const fan = (r, deg) => {
  const a = deg * Math.PI / 180, x = FAN.x + Math.sin(a) * r, z = FAN.z + Math.cos(a) * r;
  return { x, z, ry: Math.atan2(FAN.x - x, FAN.z - z) };
};
const fanAt = (x, z) => [Math.hypot(x - FAN.x, z - FAN.z), Math.abs(Math.atan2(x - FAN.x, z - FAN.z))];
export const onRiser = (x, z) => { const [r, a] = fanAt(x, z); return r >= RISER.r0 && r <= RISER.r1 && a >= RISER.a0 && a <= RISER.a1; };
export const platformEdge = (x) => PLATFORM.z1 + PLATFORM.bow * (1 - (x / PLATFORM.hx) ** 2);
function stageDeckAt(x, z) {
  if (onRiser(x, z)) return RISER.h;
  if (Math.abs(x) > PLATFORM.hx || z < PLATFORM.z0) return -Infinity;
  const edge = platformEdge(x);
  if (z <= edge) return PLATFORM.h;
  return Math.abs(x) <= 1.3 && z <= edge + 0.36 ? PLATFORM.h / 2 : -Infinity; // ขั้นบันไดกลางเวที
}
export const CAMP = { x: -16.5, z: -2.5, r: 4.6, dirt: 3.3 }, GIANT = { x: -25, z: 8 }, MILL = { x: -19, z: 27 }, RUINS = { x: 7, z: 24.5 }, GROVE = { // ใต้ต้นซากุระ ทิศตะวันออก
  x: 29, z: -4, r: 5.2,
  tree: { x: 29.4, z: -5.9 },
  rug: { x: 27.6, z: -2.7, r: 2.1 },
  cushions: [0.4, 1.9, 3.5, 5.0].map((a) => ({ x: 27.6 + Math.cos(a) * 1.35, z: -2.7 + Math.sin(a) * 1.35 })),
}, VIEW = { x: 7, z: -27.5 }, PEAK = { x: -31, z: -25.5 }, POOL = { x: -20.5, z: -16.5 }, PLAZA = { x: 0, z: 10, r: 2.4 };
// โต๊ะช่างทำปีก: ข้างทางเข้าซากหิน ห่างเสาแรกของทางกระโดดกว่า 4 ม. ทางเดินและแท่นจึงโล่ง · gate = จุดยืนคุย
export const WINGWRIGHT = { x: 4.1, z: 25.7, r: 2.1, gate: { x: 5.3, z: 24.7 } };
export const PIER = { x0: 24.6, x1: 35, z: 18.6, w: 2, z0: 17.6, z1: 19.6 };
export const SPOTS = {
  plaza: { name: "ลานแผ่นเสียง", ...PLAZA },
  table: { name: "โต๊ะไพ่", x: TABLE.x, z: TABLE.z - 3 },
  stage: { name: 'เวที', x: 0, z: 4 },
  camp: { name: 'กองไฟ', x: -14.5, z: -2.5 },
  giant: { name: 'ต้นไม้ยักษ์', x: -25, z: 10.5 },
  mill: { name: 'กังหันลม', x: -19, z: 24 },
  ruins: { name: 'ซากหิน', ...RUINS },
  bay: { name: 'อ่าวและสะพานปลา', x: 34.5, z: PIER.z },
  grove: { name: 'ป่าซากุระ', ...GROVE },
  view: { name: 'เนินชมวิว', x: 7, z: -26 },
  falls: { name: 'น้ำตก', x: -18, z: -11 },
  peak: { name: 'ยอดเขาหิมะ', ...PEAK },
};
export const STREAM = curve2([[-20.5, -16.5], [-15, -14.2], [-6, -13.6], [4, -14], [12, -11], [17, -4], [18, 4], [19.5, 10], [25, 16], [31, 22]]);
export const PATHS = [
  [[0, 5], [0, 10], [1, 15], [4, 20], [7, 24]],
  [[0, 10], [-9, 10.4], [-17, 11.6], [-24, 11]],
  [[-24, 11], [-26, 17], [-23, 22], [-19, 24]],
  [[-19, 24], [-10, 23.5], [0, 20.5], [2, 17.4]],
  [[0, 10], [8, 9], [14, 5.5], [21, 3], [27.5, -1.5]],
  [[8, 9], [13, 13.5], [18, 16.8], [23, 18.4]],
  [[-8, -2], [-12, -1.6], [-14.7, -2.5], [-15, -5.8], [-22, -7], [-27, -11], [-31, -17], [-31, -24]],
  [[-24, 11], [-21, 4.5], [-14, 1.8], [-14.7, -2.5]],
  [[8, -3], [11.2, -5.5], [10.2, -12.2], [8.4, -19], [7, -26]],
].map((p) => curve2(p));
export const BRIDGES = [{ x: 18.1, z: 3.9, ry: -0.36, len: 8, w: 2.4 }, { x: 10.2, z: -12.2, ry: Math.PI / 2 - 0.2, len: 8, w: 2.4 }];
export const FLATS = [[TABLE.x, TABLE.z, TABLE.r + 0.8], [CAMP.x, CAMP.z, 5.4], [PLAZA.x, PLAZA.z, 4.4], [GROVE.x, GROVE.z, 6], [RUINS.x, RUINS.z, 5.4]];
export const FOREST = [[-23, -10.5, 8, 4.5, 0.9], [-36, -5, 7, 9, 0.9], [-7, -23, 10, 7, 1], [21, -23, 9, 8, 1], [GROVE.x, GROVE.z - 1, 9, 8, 0.8], [-36, 22, 6, 10, 0.8], [-5, 30, 10, 4, 0.8], [38, -15, 5, 13, 0.9], [15, 30, 6, 4, 0.6]];

export const oceanK = (x, z) => Math.max((1 - Math.hypot((x - 35) / 14, (z - 25.5) / 10)) * 11, x * 0.75 + z * 0.66 - 46) + (fbm(x * 0.11 + 5, z * 0.11) - 0.5) * 4;
export function stageDist(x, z) {
  const [r, a] = fanAt(x, z);
  const rect = Math.hypot(Math.max(STAGE.x0 - x, 0, x - STAGE.x1), Math.max(STAGE.z0 - z, 0, z - STAGE.z1));
  return Math.min(rect, Math.hypot(Math.max(0, r - FAN.edge), Math.max(0, a - FAN.open) * r));
}
function heightFn(x, z) {
  let h = 0.35 + Math.max(0, fbm(x * 0.045 + 3, z * 0.045) - 0.36) * 5.4 + noise(x * 0.16, z * 0.16) * 0.3 + noise(x * 0.7, z * 0.7) * 0.06;
  const dome = (c, r, p) => p * ss(0, 1, 1 - Math.hypot(x - c.x, z - c.z) / r);
  h += dome(GIANT, 12, 2.2) + dome(MILL, 11, 3) + dome(VIEW, 13, 5);
  const mt = 1 - Math.hypot((x - PEAK.x) / 18.5, (z - PEAK.z) / 16.5);
  const ridge = 1 - Math.abs(noise(x * 0.2 + 9, z * 0.2) * 2 - 1);
  if (mt > 0) h = Math.max(h, 13 * ss(0, 1, mt * 1.05) + (ridge - 0.5) * 3.2 * Math.min(1, mt * 2.6) * (1 - ss(0.72, 0.9, mt)) + (fbm(x * 0.5, z * 0.5) - 0.5) * 1.6 * Math.min(1, mt * 3));
  // หน้าผาหลังน้ำตก
  const s = (x + 22.6) * -0.78 + (z + 18.9) * -0.62, lat = Math.abs((x + 22.6) * 0.62 - (z + 18.9) * 0.78);
  h = Math.max(h, (6.4 + noise(x * 0.5, z * 0.5) * 0.8) * ss(0, 1.5, s + (noise(x * 1.1, z * 1.1) - 0.5) * 0.7) * (1 - ss(4, 8, lat)) * (1 - ss(7, 13, s)));
  // ร่องน้ำเหนือน้ำตก ให้น้ำไหลมาในร่องก่อนพ้นปากผา
  h -= 0.75 * (1 - ss(0.5, 1.7, lat)) * ss(0.3, 1.3, s) * (1 - ss(5.5, 8, s));
  // ขอบแมพเป็นเนินแทนรั้ว ตะวันออกเฉียงใต้เปิดสู่ทะเล
  const w = oceanK(x, z);
  const e = Math.max(Math.abs(x) - HALF_X + 3, Math.abs(z) - HALF_Z + 3);
  if (e > 0) h += ss(0, 22, e) * (6 + fbm(x * 0.06, z * 0.06 + 9) * 11) * (1 - ss(-20, -6, w));
  const flat = (d, r) => { h = lerp(0, h, ss(r, r + 5, d)); };
  flat(Math.hypot(Math.max(8 - x, 0, x - 13), Math.max(21 - z, 0, z - 32)), 0.8);
  flat(stageDist(x, z), 1.4);
  for (const [cx, cz, r] of FLATS) flat(Math.hypot(x - cx, z - cz), r);
  // ชายหาดลาดเท่าเดิมให้เดินขึ้นได้ แล้วค่อยชันลงเป็นแอ่งลึกราว 4 ม. ให้มีที่ดำน้ำจริง
  h = lerp(h, 0.12 - Math.min(12, Math.max(-9, w)) * 0.25 - Math.min(2.2, Math.max(0, w - 1.5) * 0.35), ss(-8, 0, w));
  h -= 1.3 * (1 - ss(1, 4.5, Math.hypot(x - 36, z - 19.6))) * ss(0, 2, w); // ร่องน้ำปลายสะพานปลา ลอดใต้สะพานได้
  const ds = Math.min(polyDist(STREAM, x, z), Math.hypot(x - POOL.x, z - POOL.z) - 2.2);
  h = lerp(Math.min(h, -1.05), h, ss(1, 3.6, ds + (noise(x * 0.5, z * 0.5) - 0.5) * 0.9));
  // แอ่งใต้น้ำตกโดนน้ำเซาะลึก ขอบแอ่งยังตื้นให้เดินขึ้น
  h -= 1.7 * (1 - ss(0.5, 2.5, Math.hypot(x - POOL.x, z - POOL.z)));
  // ไล่ดินเข้าหาปลายสะพาน ป้องกันขอบสูงเกินก้าวและดินทะลุไม้
  for (const b of BRIDGES) {
    const dx = x - b.x, dz = z - b.z;
    const along = Math.abs(dx * Math.cos(b.ry) + dz * Math.sin(b.ry));
    const across = Math.abs(dz * Math.cos(b.ry) - dx * Math.sin(b.ry));
    const bank = ss(2.3, 3.9, along) * (1 - ss(4.2, 7, along)) * (1 - ss(1.2, 2.6, across));
    h = lerp(h, 0.43, bank);
  }
  return h;
}
export const pathK = (x, z) => 1 - ss(0.65, 1.55, Math.min(...PATHS.map((p) => polyDist(p, x, z)), stageDist(x, z) - 0.6, Math.hypot(x - CAMP.x, z - CAMP.z) - 2.3, Math.hypot(x - PLAZA.x, z - PLAZA.z) - 1.9) + (fbm(x * 0.9, z * 0.9) - 0.5) * 1.3);

// ---------- ตารางความสูง (0.5 ม.) ชนิดพื้น และเงาโคนของ ----------
export const EX = 72, EZ = 62, HR = 2;
export const NX = EX * 2 * HR + 1, NZ = EZ * 2 * HR + 1;
export const H = new Float32Array(NX * NZ);
for (let j = 0; j < NZ; j += 1) for (let i = 0; i < NX; i += 1) H[j * NX + i] = heightFn(i / HR - EX, j / HR - EZ);
export function terrainY(x, z) {
  const gx = Math.min(NX - 1.001, Math.max(0, (x + EX) * HR)), gz = Math.min(NZ - 1.001, Math.max(0, (z + EZ) * HR)), i = Math.floor(gx), j = Math.floor(gz), fx = gx - i, fz = gz - j;
  const a = H[j * NX + i], b = H[j * NX + i + 1], c = H[(j + 1) * NX + i], d = H[(j + 1) * NX + i + 1];
  return fx + fz <= 1 ? a + (b - a) * fx + (c - a) * fz : d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
}
export const slope = (x, z) => Math.hypot(terrainY(x + 0.7, z) - terrainY(x - 0.7, z), terrainY(x, z + 0.7) - terrainY(x, z - 0.7)) / 1.4;
export const LEVEL = 0.5; // สูง 1 ขั้นของหน้าผา (เมตร)
export const STEP_UP = 0.55; // เดินขึ้นหน้าผาได้เองแค่ 1 ขั้น · สูงกว่านี้ต้องกระโดด
export const MAX_LEVEL = 32;
export const BODY_RADIUS = 0.28;

export const inRect = (x, z, r, pad = 0) => x >= r.x0 - pad && x <= r.x1 + pad && z >= r.z0 - pad && z <= r.z1 + pad;

export const HAMMOCK = { post: { x: 33.2, z: -3.9 }, mid: { x: (GROVE.tree.x + 33.2) / 2, z: (GROVE.tree.z - 3.9) / 2 }, top: 0.42 };
const face = (x, z, to) => Math.atan2(to.x - x, to.z - z);
// ม้านั่งซุง 3 ตัวล้อมกองไฟ (เว้นฝั่งตะวันออกเป็นทางเข้า) · ry = หันหน้าเข้าหาไฟ
export const LOGS = [Math.PI / 2, Math.PI, -Math.PI / 2].map((a) => {
  const x = CAMP.x + Math.cos(a) * 2.3;
  const z = CAMP.z + Math.sin(a) * 2.3;
  return { x, z, ry: face(x, z, CAMP) };
});
// ---------- ที่นั่ง ----------
// kind = ท่านั่ง · y = พื้นใต้ที่นั่ง · h = ความสูงข้อสะโพกจากพื้นนั้น = ผิวเบาะ + HIP (ตัวจึงวางบนเบาะพอดี ไม่จมไม่ลอย)
// ry = ทิศที่หันหน้า · exit = จุดลุก (ไม่ใส่ = ก้าวไปข้างหน้า)
export const HIP = 0.1;
const seat = (kind, spot, top, more) => ({ kind, x: spot.x, z: spot.z, ry: spot.ry, y: 0, h: top + HIP, ...more });
const ahead = (spot, d) => ({ ...spot, x: spot.x + Math.sin(spot.ry) * d, z: spot.z + Math.cos(spot.ry) * d });
export const SOFAS = [-1, 1].map((side) => ({ side, ...fan(7.7, side * 50) }));
export const SOFA_TOP = 0.36, BENCH_TOP = 0.34, LOG_TOP = 0.4, BEANBAG_TOP = 0.3, CUSHION_TOP = 0.2;
export const BEANBAGS = [-1, 1].map((side) => ({ side, ...fan(8.6, side * 16) }));
export const STAGE_SEATS = [
  ...SOFAS.flatMap((s) => [-1.2, 0, 1.2].map((k) => seat('sofa', ahead({ x: s.x + Math.cos(s.ry) * k, z: s.z - Math.sin(s.ry) * k, ry: s.ry }, -0.1), SOFA_TOP))),
  ...BEANBAGS.map((b) => seat('beanbag', b, BEANBAG_TOP)),
];
// ม้านั่งโค้งต่อท้ายรายการ เลขที่นั่งเดิมจึงไม่เลื่อน
export const BENCH_SEATS = BENCHES.flatMap((b) => [-1, 1].flatMap((side) => b.seats.map((deg) => seat('bench', fan(b.r - 0.05, side * deg), BENCH_TOP, { y: b.y }))));
// ที่นั่งนอกเวที: ซุงตัวละ 2 · หมอน 4 · เปล 1
export const CHILL_SEATS = [
  ...LOGS.flatMap((l) => [-0.55, 0.55].map((s) => ({ x: l.x + Math.cos(l.ry) * s, z: l.z - Math.sin(l.ry) * s, ry: l.ry }))).map((l) => seat('bench', ahead(l, 0.05), LOG_TOP)),
  ...GROVE.cushions.map((c) => seat('floor', { ...c, ry: face(c.x, c.z, GROVE.rug) }, CUSHION_TOP, { exit: { x: GROVE.rug.x + (c.x - GROVE.rug.x) * 1.75, z: GROVE.rug.z + (c.z - GROVE.rug.z) * 1.75 } })),
  // เปล: นอนตามแนวผ้า หัวอยู่ฝั่งต้นไม้ ลุกออกด้านข้างฝั่งผ้าปู
  seat('hammock', { ...HAMMOCK.mid, ry: face(GROVE.tree.x, GROVE.tree.z, HAMMOCK.post) }, HAMMOCK.top, { exit: { x: HAMMOCK.mid.x - 0.42, z: HAMMOCK.mid.z + 0.8 } }),
];

export const POND_SHAPE = { x: 34, z: 24, a: 3.6, b: 2.65, n: 2.4 };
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
  if (inRect(x, z, PIER, r)) return [Math.min(x, PIER.x1 - r), Math.min(PIER.z1 - r, Math.max(PIER.z0 + r, z))];
  const rho = pondRho(x, z);
  const edge = 1 + r / POND_SHAPE.b;
  if (rho >= edge) return [x, z];
  const k = edge / Math.max(rho, 1e-3);
  return [POND_SHAPE.x + (x - POND_SHAPE.x) * k, POND_SHAPE.z + (z - POND_SHAPE.z) * k];
}

export const SKY_ROUTE = [
  [3, 16, 1], [5, 16, 2], [7, 16, 3], [9, 17, 4], [11, 15, 5],
  [9, 13, 6], [7, 14, 7], [5, 12, 8], [4, 14, 9], [2, 12, 10],
].map(([x, z, level]) => [24 - z, 20 + x, level]);
export const PILLARS = [
  ...SKY_ROUTE, [12, 21, 10], [11, 22, 10], [11, 21, 10],
];
const PILLAR_MAP = new Map(PILLARS.map(([x, z, l]) => [`${x},${z}`, l]));
export const PARKOUR = { x0: 7, x1: 13, z0: 21, z1: 32 };


export const POND = { x0: 30, x1: 38, z0: 21, z1: 27 };
export const hash2 = hash;
export const noise2 = (x, z, scale, salt = 0) => noise(x / scale + salt * 131, z / scale - salt * 71);
export const pathDist = (x, z) => Math.min(...PATHS.map(path => polyDist(path, x, z))) - 1.1;
export const onPath = (x, z) => pathDist(x, z) <= 0;
export const GRID_RES = 1 / HR;
export const GRID = { x0: -EX, z0: -EZ, nx: NX, nz: NZ };
export const gridHeight = (i, j) => H[j * NX + i];
export const slopeAt = terrainY;
export const cliffAt = (i, j) => ({ level: PILLAR_MAP.get(i + ',' + j) ?? 0, kind: 'pillar' });
const cliffHeight = (x, z) => (PILLAR_MAP.get(Math.floor(x) + "," + Math.floor(z)) ?? -Infinity) * LEVEL;
export function cellAt(i, j) {
  const pillar = cliffAt(i, j);
  if (pillar.level) return pillar;
  const level = Math.round(terrainY(i + 0.5, j + 0.5) / LEVEL);
  return { level, kind: level > 15 ? 'mountain' : level > 0 ? 'hill' : 'ground' };
}
export function deckAt(x, z) {
  const stage = stageDeckAt(x, z);
  if (stage > 0) return stage;
  if (inRect(x, z, PIER)) return 0.27;
  for (const b of BRIDGES) {
    const dx = x - b.x, dz = z - b.z, c = Math.cos(b.ry), s = Math.sin(b.ry);
    const u = (dx * c + dz * s) / b.len;
    if (Math.abs(u) <= 0.5 && Math.abs(dz * c - dx * s) <= b.w / 2) return 0.5 + 0.6 * Math.cos(Math.PI * u);
  }
  return -Infinity;
}
export const fishingSpot = (x, z) => inRect(x, z, PIER) && x >= PIER.x1 - 1.2;
export const eachCell = (fn) => {
  for (let ix = -HALF_X - 1; ix < HALF_X + 1; ix += 1) {
    for (let iz = -HALF_Z - 1; iz < HALF_Z + 1; iz += 1) {
      const { level, kind } = cellAt(ix, iz);
      fn(ix, iz, level, kind);
    }
  }
};

// ความสูงผิวพื้น (เมตร) ตรงจุด (x, z) = ผิวดินลาด หรือหน้าผาถ้าสูงกว่า
export const groundAt = (x, z) => Math.max(terrainY(x, z), deckAt(x, z), cliffHeight(x, z));

// พื้นที่รองรับตัวละคร: ผิวดินลาดใต้กลางตัว · หน้าผาใช้ช่องที่สูงที่สุดใต้รอยเท้า → ยืนริมหน้าผาได้ไม่ร่วง
// (ผิวลาดไม่ใช้มุมรอยเท้า ไม่งั้นยืนบนเนินแล้วตัวลอยเหนือพื้นฝั่งลาดลง)
export function supportAt(x, z, r = BODY_RADIUS) {
  return Math.max(
    terrainY(x, z), WATER_Y - SWIM, deckAt(x, z),
    cliffHeight(x - r, z - r), cliffHeight(x + r, z - r), cliffHeight(x - r, z + r), cliffHeight(x + r, z + r),
  );
}

// ตำแหน่งนี้มีผนังสูงเกินกว่าจะก้าวขึ้นจากความสูง y ไหม
// step = ก้าวขึ้นได้เองเท่าไหร่ · ลอยกลางอากาศใช้ AIR_STEP (ต้องลอยพ้นขอบจริงๆ ถึงจะขึ้นไปยืนได้)
export const AIR_STEP = 0.05;

export function blockedAt(x, z, y, step = STEP_UP) {
  if (deckAt(x, z) === -Infinity && slope(x, z) > 1.75 && terrainY(x, z) > Math.max(y, WATER_Y)) return true;
  return supportAt(x, z) > y + step;
}
// ใต้ผิวน้ำและไม่ได้อยู่บนสะพาน
export const inWater = (x, z, y) => y < WATER_Y - 0.06 && terrainY(x, z) < WATER_Y - 0.06;
export const nearTable = (x, z, pad = 0) => Math.hypot(x - TABLE.x, z - TABLE.z) <= TABLE.r + pad;
export function spawnAllowed(x, z) {
  return !inRect(x, z, STAGE, 1) && !inRect(x, z, PARKOUR, 1) && !nearTable(x, z, 1)
    && [CAMP, GROVE, MILL, GIANT, RUINS].every(p => Math.hypot(x - p.x, z - p.z) > (p.r ?? 3) + 1)
    && terrainY(x, z) >= 0 && slope(x, z) < 0.75 && deckAt(x, z) === -Infinity
    && pathDist(x, z) < -0.45;
}
