// พื้นลานฟังเพลง: ผิวดินลาดผืนเดียว (เนิน/ภูเขา ความสูงจาก lounge-terrain.js ตารางเดียวกับที่ใช้เดิน)
// + พื้นเวทีแผ่นไม้ + หน้าผาขอบลบมุม (ที่ราบสูง/เสากระโดด) · สีไล่ตามความชัน/ความสูง + ลายพื้นละเอียด
// (เดิมทั้งแมพเป็นขั้นบันได voxel → ดูเรียบเป็นแผ่นสีเดียว · เปลี่ยนเป็นเนินลาด 11-29)
// ภูเขาฉากหลังนอกรั้วเป็นผืนลอนโค้งต่อเนื่อง (เดินไม่ได้) แทนเสา voxel ~2,000 ต้น
import * as THREE from 'three';
import { cliffAt, GRID, GRID_RES, gridHeight, HALF_X, HALF_Z, inRect, LEVEL, noise2, hash2, onPath, POND, pondRho, slopeAt, STAGE, pathDist } from './lounge-terrain.js';
import { surfaceDetail, withSurface } from './lounge-surface.js';

const CHAMFER = 0.1; // ลบมุมขอบบนของขั้น · ต้องน้อยกว่าครึ่งขั้น (LEVEL) ไม่งั้นหน้าบนหาย
const POND_BED = -0.6; // ก้นสระ (ผิวน้ำอยู่ -0.25)
const OUTSIDE = -0.45; // เลยรั้วออกไปลาดลงหาทุ่งหญ้า (= ความสูงทุ่งใน lounge-world.js)
const BACKDROP_STEP = 0.5; // ความละเอียดผืนภูเขาฉากหลัง (เมตรต่อช่อง)

const onDance = (x, z) => Math.hypot(x, z - 0.6) <= 3; // = DANCE_FLOOR ใน lounge-world.js (import วนกันไม่ได้)

// ---------- สี ----------
const hex = (h) => new THREE.Color(h);
const PAL = {
  grass: [hex(0x4fa83f), hex(0x6dc455), hex(0x3e8948)],
  dry: hex(0xa8b04a), // หญ้าแห้งเหลืองเป็นหย่อม
  lush: hex(0x2f7a3e), // หญ้ารกเข้มเป็นหย่อม
  path: [hex(0xdcc193), hex(0xe4a672)],
  plank: [hex(0xb86f50), hex(0xa65f43), hex(0xc27c5a)],
  rug: [hex(0xa22633), hex(0xc42f3c)],
  bed: hex(0x2f6f73),
  dirt: [hex(0x733e39), hex(0x8f563b), hex(0x5e3a30)],
  rock: [hex(0x5a6988), hex(0x4a5675), hex(0x6f7f9c)],
  stone: [hex(0x8b9bb4), hex(0x7a8aa6)],
  snow: [hex(0xffffff), hex(0xe3ecfb)],
  mesaTop: [hex(0xe4a672), hex(0xead4aa)],
  mesaSide: [hex(0xb86f50), hex(0xbe4a2f), hex(0xa65f43), hex(0xd08a5c)],
  pillarTop: [hex(0x2ce8f5), hex(0x1aa6e0)],
  pillarSide: [hex(0x3a4466), hex(0x262b44)],
};
const tmp = new THREE.Color();
// ผสม 2 สีตาม noise ของตำแหน่งจุดยอด (ไม่ใช่สุ่มรายช่อง) → ช่องติดกันสีต่อกันเนียน ไม่เป็นลายหมากรุก
const blend = (pair, x, z, scale, salt) => tmp.copy(pair[0]).lerp(pair[1], noise2(x, z, scale, salt));

const smooth = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
// จุดยอดนี้ติดทางเดินไหม (ระยะ 0.6 จากขอบทาง) → หญ้าริมทางโดนเหยียบจนซีด
const nearPath = (x, z) => !onPath(x, z) && (onPath(x + 0.6, z) || onPath(x - 0.6, z) || onPath(x, z + 0.6) || onPath(x, z - 0.6));

// ชนิดผิวหน้าบนของช่อง
function surfaceOf(ix, iz, level, kind) {
  const cx = ix + 0.5;
  const cz = iz + 0.5;
  if (level > 0) {
    if (kind === 'mesa' || kind === 'pillar') return kind;
    if (level >= 8) return 'snow';
    if (level >= 5) return 'stone';
    return 'grass';
  }
  if (pondRho(cx, cz) < 0.95) return 'pond';
  if (inRect(cx, cz, STAGE)) return onDance(cx, cz) ? 'rug' : 'plank';
  if (onPath(cx, cz)) return 'path';
  return 'grass';
}

// สีหน้าบน ณ จุดยอด (x, z) ของช่อง (ix, iz)
function topColor(surface, ix, iz, x, z, level) {
  switch (surface) {
    case 'pond': return tmp.copy(PAL.bed);
    case 'rug': return tmp.copy(PAL.rug[(ix + iz) & 1]);
    // ไม้ทีละแผ่น: เปิดลายผิว = สีเดียว แล้ว shader แบ่งกระดานเอง (surfPlank) · ปิด = สลับสีรายช่องแบบเดิม
    case 'plank': return tmp.copy(PAL.plank[surfaceDetail() ? 0 : Math.floor(hash2(ix, iz * 7) * 3)]);
    case 'path': return blend(PAL.path, x, z, 2.5, 3);
    case 'mesa': return blend(PAL.mesaTop, x, z, 2, 4);
    case 'pillar': return tmp.copy(PAL.pillarTop[(ix + iz) & 1]);
    case 'snow': return blend(PAL.snow, x, z, 1.5, 5);
    case 'stone': return blend(PAL.stone, x, z, 1.5, 6);
    default: { // หญ้า: สองโทนไล่ตาม noise ใหญ่ + จุดเข้มประปราย · บนเนินสูงหญ้าซีดลงนิด
      const c = blend(PAL.grass, x, z, 3.5, 1);
      if (noise2(x, z, 1.2, 2) > 0.72) c.lerp(PAL.grass[2], 0.5);
      // หย่อมใหญ่หญ้าแห้ง/หญ้ารก (scale ต่างจากโทนหลัก) → สนามไม่เป็นผืนเขียวเดียว · ใช้ smoothstep ให้ขอบหย่อมนุ่ม
      const dry = noise2(x, z, 7, 31);
      const lush = noise2(x, z, 5.5, 41);
      c.lerp(PAL.dry, smooth(0.62, 0.85, dry) * 0.55);
      c.lerp(PAL.lush, smooth(0.6, 0.85, lush) * 0.5);
      // ริมทางเดิน: ดินโผล่/หญ้าบาง (คนเหยียบบ่อย)
      if (nearPath(x, z)) c.lerp(PAL.path[0], 0.35);
      return level > 2 ? c.lerp(PAL.stone[1], (level - 2) * 0.08) : c;
    }
  }
}

// สีผนังข้างช่องที่ความสูง y (เป็นชั้นๆ เหมือนชั้นดิน/หิน) · ล่างสุดมืดลง = เงาซอกแบบถูกๆ
function sideColor(surface, ix, iz, y, bottom) {
  const band = Math.floor(y / LEVEL + 0.001);
  const r = hash2(ix * 13 + band, iz * 5 - band);
  let pal = PAL.dirt;
  if (surface === 'mesa') pal = PAL.mesaSide;
  else if (surface === 'pillar') pal = PAL.pillarSide;
  else if (surface === 'snow' || surface === 'stone' || band >= 4) pal = PAL.rock;
  else if (surface === 'pond') pal = PAL.stone;
  tmp.copy(pal[Math.floor(r * pal.length)]);
  return tmp.multiplyScalar(0.65 + 0.35 * Math.min(1, (y - bottom) / 0.6));
}

// ---------- ตัวเก็บสามเหลี่ยม ----------
function collector() {
  const pos = [];
  const col = [];
  const kinds = [];
  let kind = 0;
  const vert = (x, y, z, c) => { pos.push(x, y, z); col.push(c.r, c.g, c.b); kinds.push(kind); };
  return {
    // ชนิดผิวของหน้าที่จะเติมต่อจากนี้ (เลขตาม 'blocks' ใน lounge-surface.js)
    use(k) { kind = k; },
    // สี่เหลี่ยม a-b-c-d (เรียงรอบรูป) · colorAt(x, y, z) คืนสีของจุดนั้น
    quad(a, b, c, d, colorAt) {
      for (const p of [a, b, c, a, c, d]) vert(p[0], p[1], p[2], colorAt(p[0], p[1], p[2]));
    },
    tri(a, b, c, colorAt) {
      for (const p of [a, b, c]) vert(p[0], p[1], p[2], colorAt(p[0], p[1], p[2]));
    },
    geometry() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.setAttribute('aKind', new THREE.Float32BufferAttribute(kinds, 1));
      g.computeVertexNormals(); // ไม่มี index → ได้ normal รายหน้า (หน้าเรียบ ขอบลบมุมสะท้อนแสงชัด)
      return g;
    },
  };
}

// ---------- พื้นที่เดินได้ ----------
// ด้าน 4 ทิศของช่อง: dx/dz = ทิศไปหาช่องข้างๆ
const SIDES = [
  { dx: -1, dz: 0 }, { dx: 1, dz: 0 }, { dx: 0, dz: -1 }, { dx: 0, dz: 1 },
];
const sstep = THREE.MathUtils.smoothstep;
const edgeOut = (x, z) => Math.max(Math.abs(x) - HALF_X, Math.abs(z) - HALF_Z); // > 0 = เลยรั้วออกไป

// ความสูงที่ "วาด" ของจุดตาราง: = ความสูงที่เดิน ยกเว้นก้นสระ (แอ่งลงไป) และเลยรั้ว (ลาดลงไปหาทุ่งหญ้า -0.45)
function visualY(x, z, h) {
  // ขอบสระลาดลงเป็นแอ่ง (ไม่ใช่หลุมขอบตั้ง) → แนวที่ดินตัดผิวน้ำกลายเป็นชายฝั่งโค้งตามรูปสระเอง
  const rho = pondRho(x, z);
  if (rho < 1) return h + (POND_BED - h) * sstep(1 - rho, 0, 0.22);
  return h + OUTSIDE * sstep(edgeOut(x, z), 0.8, 2.3);
}

// สีผิวดินลาด ณ จุดยอด: หญ้า (หย่อมแห้ง/รก) → ที่ชันเป็นดิน/หิน → สูงขึ้นหญ้าซีดปนหิน → ยอดหิมะ · ทางเดินขอบไม่ตรง · ก้นสระ
// ขอบทุกเขตเหลื่อมด้วย noise → ไม่เป็นเส้นตรง
const slopeTmp = new THREE.Color();
const surfTmp = [0, 0, 0]; // น้ำหนักลายผิวของจุดล่าสุดที่คิดสี: ทาง/ก้นสระ, หินหรือดินโผล่, หิมะ (ที่เหลือ = หญ้า)
function slopeColor(x, z, y, steep) {
  surfTmp[0] = 1;
  surfTmp[1] = surfTmp[2] = 0;
  if (pondRho(x, z) < 0.97) return slopeTmp.copy(PAL.bed); // ในแอ่งสระ = สีก้นสระ (ขอบตามรูปโค้ง)
  const jitter = (noise2(x, z, 1.1, 12) - 0.5) * 0.5;
  // ต้อง copy ออกจาก tmp: blend()/topColor() เขียนทับ tmp ตัวเดียวกัน ถ้าใช้ตรงๆ สีหญ้าจะโดนสีหิน/หิมะทับหมด (เคยออกมาขาวทั้งลาน)
  const c = slopeTmp.copy(topColor('grass', 0, 0, x, z, 0));
  // ชัน → ดินโผล่ (ต่ำ) / หินโผล่ (สูง)
  const bare = sstep(steep + jitter * 0.25, 0.2, 0.38);
  if (bare > 0) c.lerp(y > 2.2 ? blend(PAL.rock, x, z, 1.4, 13) : blend(PAL.dirt, x, z, 1.4, 14), bare * 0.6);
  // สูง → หญ้าบาง ปนหินเทา · ยอด → หิมะ
  const high = sstep(y + jitter, 2.4, 3.6) * 0.7;
  c.lerp(blend(PAL.stone, x, z, 1.5, 6), high);
  const snow = sstep(y + jitter * 1.5 - steep * 1.5, 3.7, 4.3);
  c.lerp(blend(PAL.snow, x, z, 1.5, 5), snow);
  // ทางเดินดินขอบหยักๆ
  const onTrail = 1 - sstep(pathDist(x, z) + jitter * 0.6, -0.25, 0.2);
  if (onTrail > 0) c.lerp(blend(PAL.path, x, z, 2.5, 3), onTrail);
  surfTmp[0] = onTrail;
  surfTmp[1] = Math.max(bare, high) * (1 - snow) * (1 - onTrail);
  surfTmp[2] = snow * (1 - onTrail);
  return c;
}

// เงาซอกแบบถูกๆ: จุดที่ติดโคนหน้าผา (ที่ราบสูง/เสา) มืดลง → พื้นกับผนังแยกกันชัด ไม่แบนติดกัน
function cliffShade(x, z, y) {
  let up = 0;
  for (const [dx, dz] of [[-0.45, 0], [0.45, 0], [0, -0.45], [0, 0.45]]) {
    up = Math.max(up, cliffAt(Math.floor(x + dx), Math.floor(z + dz)).level * LEVEL - y);
  }
  return 1 - 0.3 * sstep(up, 0.2, 1.5);
}

// ลายละเอียดพื้น (ขาว-เทาเป็นจุดๆ) คูณทับสีจุดยอด → เห็นเม็ดหญ้า/ดินแม้ยืนใกล้ · สร้างด้วยโค้ด ไม่ต้องโหลดรูป
function detailTexture() {
  if (typeof document === 'undefined') return null; // Node (test) ไม่มี canvas
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d');
  const img = g.createImageData(size, size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      // จุดละเอียด + ด่างนุ่มๆ (wrap ขอบให้ต่อกันไม่เห็นรอยต่อ)
      const fine = hash2(x * 7 + 3, y * 13 + 5);
      const blot = noise2(x, y, 16, 2) * 0.5 + noise2(x, y, 6, 3) * 0.5;
      const v = Math.round(255 * (0.8 + fine * 0.12 + blot * 0.08));
      const i = (y * size + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// ผิวดินลาดผืนเดียว (ตาราง GRID_RES) · normal คิดจากความสูงรอบจุด → แสงไล่เนียนตามเนิน ไม่เป็นเหลี่ยม
function buildSlopeMesh() {
  const { nx, nz, x0, z0 } = GRID;
  const pos = new Float32Array(nx * nz * 3);
  const nor = new Float32Array(nx * nz * 3);
  const col = new Float32Array(nx * nz * 3);
  const uv = new Float32Array(nx * nz * 2);
  const surf = new Float32Array(nx * nz * 3);
  const vy = (i, j) => {
    const ci = Math.min(nx - 1, Math.max(0, i));
    const cj = Math.min(nz - 1, Math.max(0, j));
    return visualY(x0 + ci * GRID_RES, z0 + cj * GRID_RES, gridHeight(ci, cj));
  };
  const n = new THREE.Vector3();
  for (let i = 0; i < nx; i += 1) {
    for (let j = 0; j < nz; j += 1) {
      const k = i * nz + j;
      const x = x0 + i * GRID_RES;
      const z = z0 + j * GRID_RES;
      const y = vy(i, j);
      n.set(vy(i - 1, j) - vy(i + 1, j), 2 * GRID_RES, vy(i, j - 1) - vy(i, j + 1)).normalize();
      pos.set([x, y, z], k * 3);
      nor.set([n.x, n.y, n.z], k * 3);
      const c = slopeColor(x, z, y, 1 - n.y).multiplyScalar(cliffShade(x, z, y));
      col.set([c.r, c.g, c.b], k * 3);
      uv.set([x / 3, z / 3], k * 2);
      surf.set(surfTmp, k * 3);
    }
  }
  // สามเหลี่ยม (a,d,b) + (a,c,d) = แนวทแยงเดียวกับ slopeAt ใน lounge-terrain.js · เว้นพื้นเวที (วาดแยก ไม้ขอบคม)
  const index = [];
  for (let i = 0; i < nx - 1; i += 1) {
    for (let j = 0; j < nz - 1; j += 1) {
      const cx = x0 + (i + 0.5) * GRID_RES;
      const cz = z0 + (j + 0.5) * GRID_RES;
      if (inRect(cx, cz, STAGE)) continue;
      const a = i * nz + j;
      const b = (i + 1) * nz + j;
      const c = i * nz + j + 1;
      const d = (i + 1) * nz + j + 1;
      index.push(a, d, b, a, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setAttribute('aSurf', new THREE.BufferAttribute(surf, 3));
  geo.setIndex(index);
  const mesh = new THREE.Mesh(geo, withSurface(new THREE.MeshLambertMaterial({ vertexColors: true, map: surfaceDetail() ? null : detailTexture() }), 'terrain'));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// พื้นเวที: แผ่นไม้/พรมทีละช่อง สีขอบคม (ใช้จุดยอดร่วมกับผืนลาดไม่ได้ ไม่งั้นสีไม้เบลอเข้าหากัน)
function buildStageFloor(out) {
  for (let ix = STAGE.x0; ix < STAGE.x1; ix += 1) {
    for (let iz = STAGE.z0; iz < STAGE.z1; iz += 1) {
      const surface = surfaceOf(ix, iz, 0, 'ground');
      const top = (x, _y, z) => topColor(surface, ix, iz, x, z, 0);
      out.use(surface === 'rug' ? 1 : 0);
      out.quad([ix, 0, iz], [ix + 1, 0, iz], [ix + 1, 0, iz + 1], [ix, 0, iz + 1], top);
    }
  }
}

// หน้าผา (ที่ราบสูง/บันได/เสากระโดด): กล่องขอบลบมุมแบบเดิม · ผนังลงไปถึงช่องหน้าผาข้างๆ หรือฝังลงใต้ผิวดินลาด
function cliffBottom(ix, iz, side) {
  const nx = ix + side.dx;
  const nz = iz + side.dz;
  const n = cliffAt(nx, nz).level;
  if (n) return n * LEVEL;
  // ขอบที่ติดกัน: ใช้จุดต่ำสุดของผิวลาดตามขอบ แล้วฝังลึกลงไปอีกนิด (ผิวลาดไม่แบน กันเห็นช่องโหว่ใต้ผนัง)
  const ex0 = side.dx === 1 ? ix + 1 : ix;
  const ez0 = side.dz === 1 ? iz + 1 : iz;
  const ex1 = side.dz === 0 ? ex0 : ex0 + 1;
  const ez1 = side.dx === 0 ? ez0 : ez0 + 1;
  return Math.min(slopeAt(ex0, ez0), slopeAt((ex0 + ex1) / 2, (ez0 + ez1) / 2), slopeAt(ex1, ez1)) - 0.15;
}

function buildCliffs(out) {
  for (let ix = -HALF_X - 1; ix < HALF_X + 1; ix += 1) {
    for (let iz = -HALF_Z - 1; iz < HALF_Z + 1; iz += 1) {
      const cliff = cliffAt(ix, iz);
      if (cliff.level) addCliffCell(out, ix, iz, cliff.level, cliff.kind);
    }
  }
}

function addCliffCell(out, ix, iz, level, kind) {
  const surface = kind;
  const h = level * LEVEL;
  const x0 = ix;
  const x1 = ix + 1;
  const z0 = iz;
  const z1 = iz + 1;
  const lower = SIDES.map((s) => cliffBottom(ix, iz, s));
  const cut = lower.map((n) => (n < h - 0.01 ? CHAMFER : 0)); // ลบมุมเฉพาะด้านที่ต่ำลง
  const [cL, cR, cB, cF] = cut;
  const top = (x, _y, z) => topColor(surface, ix, iz, x, z, level);
  const ht = h - CHAMFER;

  out.use(kind === 'mesa' ? 2 : 4);
  // หน้าบน (หดเข้าตรงด้านที่ลบมุม)
  out.quad([x0 + cL, h, z0 + cB], [x1 - cR, h, z0 + cB], [x1 - cR, h, z1 - cF], [x0 + cL, h, z1 - cF], top);

  // แถบลาดลบมุม + ปิดรูสามเหลี่ยมที่ปลายแถบ (ตรงที่ด้านข้างไม่ได้ลบมุม)
  if (cL) {
    out.quad([x0 + CHAMFER, h, z0 + cB], [x0 + CHAMFER, h, z1 - cF], [x0, ht, z1 - cF], [x0, ht, z0 + cB], top);
    if (!cB) out.tri([x0, h, z0], [x0 + CHAMFER, h, z0], [x0, ht, z0], top);
    if (!cF) out.tri([x0, h, z1], [x0 + CHAMFER, h, z1], [x0, ht, z1], top);
  }
  if (cR) {
    out.quad([x1 - CHAMFER, h, z0 + cB], [x1, ht, z0 + cB], [x1, ht, z1 - cF], [x1 - CHAMFER, h, z1 - cF], top);
    if (!cB) out.tri([x1, h, z0], [x1 - CHAMFER, h, z0], [x1, ht, z0], top);
    if (!cF) out.tri([x1, h, z1], [x1 - CHAMFER, h, z1], [x1, ht, z1], top);
  }
  if (cB) {
    out.quad([x0 + cL, h, z0 + CHAMFER], [x0 + cL, ht, z0], [x1 - cR, ht, z0], [x1 - cR, h, z0 + CHAMFER], top);
    if (!cL) out.tri([x0, h, z0], [x0, h, z0 + CHAMFER], [x0, ht, z0], top);
    if (!cR) out.tri([x1, h, z0], [x1, h, z0 + CHAMFER], [x1, ht, z0], top);
  }
  if (cF) {
    out.quad([x0 + cL, h, z1 - CHAMFER], [x1 - cR, h, z1 - CHAMFER], [x1 - cR, ht, z1], [x0 + cL, ht, z1], top);
    if (!cL) out.tri([x0, h, z1], [x0, h, z1 - CHAMFER], [x0, ht, z1], top);
    if (!cR) out.tri([x1, h, z1], [x1, h, z1 - CHAMFER], [x1, ht, z1], top);
  }
  // มุมที่ลบสองด้าน: สามเหลี่ยมเอียงตัดมุม + สามเหลี่ยมเล็กแนวนอนปิดฐาน
  const corner = (xa, za, sx, sz) => {
    out.tri([xa + sx * CHAMFER, h, za + sz * CHAMFER], [xa, ht, za + sz * CHAMFER], [xa + sx * CHAMFER, ht, za], top);
    out.tri([xa, ht, za + sz * CHAMFER], [xa, ht, za], [xa + sx * CHAMFER, ht, za], top);
  };
  if (cL && cB) corner(x0, z0, 1, 1);
  if (cL && cF) corner(x0, z1, 1, -1);
  if (cR && cB) corner(x1, z0, -1, 1);
  if (cR && cF) corner(x1, z1, -1, -1);

  // ผนังลงไปหาช่องข้างๆ ที่ต่ำกว่า · ตัดเป็นท่อนทีละขั้น ให้แต่ละท่อนได้สีชั้นหินของตัวเอง
  out.use(kind === 'mesa' ? 3 : 4);
  lower.forEach((n, side) => {
    if (!cut[side]) return;
    const wallAt = (ya, yb) => {
      const color = (_x, y) => sideColor(surface, ix, iz, Math.min(y, yb - 0.001), n);
      if (side === 0) out.quad([x0, yb, z0], [x0, yb, z1], [x0, ya, z1], [x0, ya, z0], color);
      else if (side === 1) out.quad([x1, yb, z0], [x1, ya, z0], [x1, ya, z1], [x1, yb, z1], color);
      else if (side === 2) out.quad([x0, yb, z0], [x0, ya, z0], [x1, ya, z0], [x1, yb, z0], color);
      else out.quad([x0, yb, z1], [x1, yb, z1], [x1, ya, z1], [x0, ya, z1], color);
    };
    let ya = n;
    while (ya < ht - 0.001) {
      const yb = Math.min(ht, (Math.floor(ya / LEVEL + 0.001) + 1) * LEVEL);
      wallAt(ya, yb);
      ya = yb;
    }
  });
}

// พื้นทั้งลาน = ผิวดินลาด + พื้นเวที + หน้าผา (Group เดียว · raycast คลิกเดินหาลูกให้เอง)
export function coverGroundWithSnow(mesh) {
  const { geometry } = mesh;
  const original = geometry.getAttribute('color');
  const positions = geometry.getAttribute('position');
  const snow = original.clone();
  const white = hex(0xe1f1fa);
  const color = new THREE.Color();
  for (let i = 0; i < positions.count; i += 1) {
    const x = positions.getX(i);
    const z = positions.getZ(i);
    // เว้นผิวน้ำและให้ทางเดินยังมีสีเดิมโผล่ผ่านหิมะ
    if (pondRho(x, z) < 1) continue;
    const coverage = onPath(x, z) ? 0.42 : 0.88;
    color.fromBufferAttribute(original, i).lerp(white, coverage);
    snow.setXYZ(i, color.r, color.g, color.b);
  }
  return (enabled) => {
    geometry.setAttribute('color', enabled ? snow : original);
  };
}

export function buildTerrainMesh() {
  const out = collector();
  buildStageFloor(out);
  buildCliffs(out);
  // DoubleSide: ไม่ต้องห่วงลำดับจุดของแต่ละหน้า (three กลับ normal ให้เองเมื่อมองด้านหลัง)
  const blocks = new THREE.Mesh(out.geometry(), withSurface(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 'blocks'));
  blocks.castShadow = true;
  blocks.receiveShadow = true;
  const group = new THREE.Group();
  group.add(buildSlopeMesh(), blocks);
  return group;
}

// ผิวน้ำในสระ: แผ่นใสสะท้อนแสงแดด (Phong ให้จุดวาวจากดวงอาทิตย์) มองทะลุเห็นก้นสระ
// แผ่นเป็นสี่เหลี่ยมเต็มกรอบ POND แต่ส่วนนอกรูปสระจมอยู่ใต้ดิน (ดิน y 0 สูงกว่าน้ำ -0.25) → เห็นแค่น้ำในแอ่งโค้ง
// สีไล่ตามความลึก: ริมฝั่งฟ้าอมเขียวใส → กลางสระน้ำเงินเข้ม (ดูมีความลึก น่ามีปลา)
const SHALLOW = new THREE.Color(0x5fd6c8);
const DEEP = new THREE.Color(0x0b4f7a);
export function buildWater() {
  const w = POND.x1 - POND.x0;
  const d = POND.z1 - POND.z0;
  const geo = new THREE.PlaneGeometry(w, d, w * 3, d * 3);
  geo.rotateX(-Math.PI / 2);
  const cx = (POND.x0 + POND.x1) / 2;
  const cz = (POND.z0 + POND.z1) / 2;
  const pos = geo.attributes.position;
  const colors = [];
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i += 1) {
    const rho = pondRho(pos.getX(i) + cx, pos.getZ(i) + cz);
    c.copy(SHALLOW).lerp(DEEP, sstep(1 - rho, 0.05, 0.7));
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const mat = new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0xd8f6ff, shininess: 110, transparent: true, opacity: 0.84 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set((POND.x0 + POND.x1) / 2, -0.25, (POND.z0 + POND.z1) / 2);
  mesh.receiveShadow = true;
  const base = Float32Array.from(geo.attributes.position.array);
  // คลื่นเบาๆ: ขยับความสูงจุดยอดก่อนวาดทุกเฟรม (จุดยอดไม่กี่ร้อยจุด เบามาก)
  // ใช้ onBeforeRender → ไม่ต้องให้ lounge.js เรียก · ไม่ได้อยู่ในรอบวาดเงา (ไม่ cast เงา) จึงคิดแค่ครั้งเดียวต่อเฟรม
  mesh.onBeforeRender = () => {
    const t = performance.now() / 1000;
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i += 1) {
      const x = base[i * 3];
      const z = base[i * 3 + 2];
      p.setY(i, Math.sin(x * 2.1 + t * 1.6) * 0.014 + Math.cos(z * 2.7 - t * 1.3) * 0.014 + Math.sin((x + z) * 4.3 + t * 2.4) * 0.005);
    }
    p.needsUpdate = true;
    geo.computeVertexNormals();
  };
  return mesh;
}

// ---------- ภูเขาฉากหลัง ----------
const PAD = 11; // ระยะที่ภูเขาแผ่ออกไปนอกรั้ว
export function backdropHeight(x, z) {
  // ระยะห่างจากขอบลาน (สูตรเดียวกับแบบ voxel เดิม แต่ต่อเนื่อง ไม่ปัดเป็นขั้น)
  const d = Math.max(-HALF_X - 0.5 - x, x - HALF_X - 0.5, -HALF_Z - 0.5 - z, z - HALF_Z - 0.5);
  const ramp = THREE.MathUtils.clamp((d - 1.5) / 4, 0, 1);
  const smooth = ramp * ramp * (3 - 2 * ramp);
  const hills = (1 + noise2(x, z, 4, 5) * 11) * LEVEL; // ลอนใหญ่ (สูงสุด ~6 ม.)
  const rugged = (noise2(x, z, 1.3, 9) - 0.5) * 0.9; // ผิวขรุขระเล็กๆ ไม่ให้เนียนเหมือนพลาสติก
  return -0.7 + smooth * (hills + rugged + 0.7);
}

export function buildBackdrop() {
  const w = (HALF_X + PAD) * 2;
  const d = (HALF_Z + PAD) * 2;
  const geo = new THREE.PlaneGeometry(w, d, Math.round(w / BACKDROP_STEP), Math.round(d / BACKDROP_STEP));
  geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i += 1) p.setY(i, backdropHeight(p.getX(i), p.getZ(i)));
  geo.computeVertexNormals();
  // สีตามความสูง + ความชัน: ล่าง = หญ้า · ชัน/สูงขึ้น = หิน · ยอด = หิมะ (ขอบไม่ตรงเป๊ะ มี noise เหลื่อม)
  const n = geo.attributes.normal;
  const colors = [];
  const surf = [];
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i += 1) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const jitter = (noise2(x, z, 1.1, 7) - 0.5) * 0.9;
    const steep = 1 - n.getY(i);
    c.copy(PAL.grass[0]).lerp(PAL.grass[2], noise2(x, z, 3, 8));
    const rockK = THREE.MathUtils.smoothstep(y + jitter + steep * 6, 1.6, 2.8);
    c.lerp(tmp.copy(PAL.rock[0]).lerp(PAL.rock[2], noise2(x, z, 1.5, 10)), rockK);
    const snow = THREE.MathUtils.smoothstep(y + jitter - steep * 3, 3.9, 4.5);
    c.lerp(PAL.snow[1], snow);
    colors.push(c.r, c.g, c.b);
    surf.push(0, rockK * (1 - snow), snow);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('aSurf', new THREE.Float32BufferAttribute(surf, 3));
  const mesh = new THREE.Mesh(geo, withSurface(new THREE.MeshLambertMaterial({ vertexColors: true }), 'terrain'));
  // ไม่ทำ/ไม่รับเงา: อยู่นอกกรอบเงาของดวงอาทิตย์อยู่แล้ว แต่จะถูกวาดซ้ำในรอบเงาทุกเฟรม = เปลือง FPS
  return mesh;
}
