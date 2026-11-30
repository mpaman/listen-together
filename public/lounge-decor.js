// ของประดับธรรมชาติชั้นที่สอง (แค่ภาพ ไม่ชน ไม่แตะ blocks) — เฉพาะของที่ "อยู่ถูกที่" ไม่โรยทั่วลาน
// หินฝังริมทางเดิน · เห็ดโคนต้นไม้ · กกกับใบบัวในสระ
// (11-29 เคยใส่พุ่มไม้/หญ้าสูง/แปลงดอกไม้ทั่วลานด้วย → Man ว่ารก ไม่ได้แก้ที่ปัญหาพื้นเรียบ เลยถอดออก แก้ที่พื้นลาดแทน)
// ทุกชนิดเป็น InstancedMesh เดียวต่อรูปทรง → draw call เพิ่มแค่ไม่กี่ครั้ง
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CAMP, groundAt, HALF_X, HALF_Z, inRect, onPath, pathDist, PIER, PLAZA, POND, pondEdge, pondRho } from './lounge-terrain.js';

const PEBBLE = [0xc2b59b, 0xa89a80, 0xd4c8ae, 0x8b9bb4];
const MUSH = [0xe43b44, 0xf77622, 0xead4aa];

const pick = (list, rand) => list[Math.floor(rand() * list.length)];

// เห็ด: ก้านทรงกระบอก + หมวกครึ่งทรงกลม (ทั้งดอกสีเดียวตาม instance → draw call เดียว)
function mushroomGeometry() {
  const stem = new THREE.CylinderGeometry(0.025, 0.035, 0.12, 6).translate(0, 0.06, 0);
  const cap = new THREE.SphereGeometry(0.07, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.7, 1).translate(0, 0.11, 0);
  return mergeGeometries([stem, cap]);
}

// กก: ก้านยาว + หัวกกทรงไส้กรอก (รวมเป็นชิ้นเดียว สีตามก้าน)
function reedGeometry() {
  const stem = new THREE.CylinderGeometry(0.012, 0.016, 0.9, 4).translate(0, 0.45, 0);
  const head = new THREE.CapsuleGeometry(0.03, 0.12, 2, 6).translate(0, 0.82, 0);
  return mergeGeometries([stem, head]);
}

/**
 * @param {THREE.Scene} scene
 * @param {{ rand: () => number, instanced: Function, trees: {x:number,z:number}[] }} env
 */
export function buildDecor(scene, { rand, instanced, trees }) {
  // ---------- หินฝังริมทางเดิน + กรวด: ขอบทางไม่เป็นเส้นตรง ----------
  const pebbles = [];
  for (let i = 0; pebbles.length < 170 && i < 4000; i += 1) {
    const x = (rand() * 2 - 1) * (HALF_X - 0.5);
    const z = (rand() * 2 - 1) * (HALF_Z - 0.5);
    if (!onPath(x, z) || inRect(x, z, POND, 0.4)) continue; // ทางเส้นขวางตัดผ่านสระ → ไม่ให้หินลอยน้ำ
    // หนาแน่นริมทาง บางตรงกลาง (ตรงกลางคือที่คนเดินจนหินหลุด)
    if (Math.hypot(x - PLAZA.x, z - PLAZA.z) < PLAZA.r + 0.5 || Math.hypot(x - CAMP.x, z - CAMP.z) < CAMP.r) continue; // ลานแผ่นเสียง/กองไฟโล่งไว้
    const edge = -pathDist(x, z);
    if (edge > 0.45 && rand() < 0.8) continue;
    const big = edge < 0.35 && rand() < 0.35;
    const s = big ? 0.22 + rand() * 0.14 : 0.06 + rand() * 0.07;
    pebbles.push({ x, y: groundAt(x, z) + s * 0.12, z, sx: s * 1.4, sy: s * 0.4, sz: s, rx: rand() * 0.3, ry: rand() * 6, color: pick(PEBBLE, rand) });
  }
  instanced(scene, new THREE.DodecahedronGeometry(1, 0), pebbles, { flat: true, shadow: false, decor: true, surface: 'stone' });

  // ---------- เห็ดโคนต้นไม้ (เฉพาะบางต้น จะได้ไม่ดูเป็นแพทเทิร์น) ----------
  const mush = [];
  for (const t of trees) {
    if (rand() < 0.55) continue;
    const color = pick(MUSH, rand);
    const n = 2 + Math.floor(rand() * 4);
    const a0 = rand() * Math.PI * 2;
    for (let k = 0; k < n; k += 1) {
      const a = a0 + (rand() - 0.5) * 1.2;
      const d = 0.4 + rand() * 0.35;
      const s = 0.7 + rand() * 0.8;
      const x = t.x + Math.cos(a) * d;
      const z = t.z + Math.sin(a) * d;
      mush.push({ x, y: groundAt(x, z) - 0.01, z, sx: s, sy: s, sz: s, rz: (rand() - 0.5) * 0.3, color });
    }
  }
  instanced(scene, mushroomGeometry(), mush, { shadow: false, decor: true });

  // ---------- สระ: กกขึ้นริมน้ำเป็นกระจุก + ใบบัวลอยน้ำ ----------
  const reeds = [];
  const reedClump = (x, z) => {
    for (let k = 0; k < 5 + Math.floor(rand() * 5); k += 1) {
      const s = 0.7 + rand() * 0.5;
      reeds.push({ x: x + (rand() - 0.5) * 0.6, y: -0.3, z: z + (rand() - 0.5) * 0.6, sx: 1, sy: s, sz: 1, rx: (rand() - 0.5) * 0.25, rz: (rand() - 0.5) * 0.25, color: pick([0x5fb84a, 0x4fa83f, 0x8fbf4a], rand) });
    }
  };
  for (let th = 0; th < Math.PI * 2; th += 0.22) {
    const { x, z } = pondEdge(th, 0.9);
    if (x < PIER.x1 + 0.8 && z > PIER.z0 - 0.8 && z < PIER.z1 + 0.8) continue; // ข้างสะพานโล่งไว้ มองเห็นทุ่นตกปลา
    if (rand() < 0.6) reedClump(x, z);
  }
  instanced(scene, reedGeometry(), reeds, { shadow: false, decor: true });

  const pads = [];
  const flowers = [];
  for (let i = 0; pads.length < 14 && i < 80; i += 1) {
    const x = POND.x0 + 1 + rand() * (POND.x1 - POND.x0 - 2);
    const z = POND.z0 + 1 + rand() * (POND.z1 - POND.z0 - 2);
    if (pondRho(x, z) > 0.8) continue; // ริมตื้นๆ ไม่มีบัว (กกขึ้นแทน)
    if (Math.abs(z - (PIER.z0 + PIER.z1) / 2) < 1.2 && x < PIER.x1 + 3) continue; // หน้าสะพาน = ทางเหวี่ยงเบ็ด
    if (pads.some((p) => Math.hypot(p.x - x, p.z - z) < 0.7)) continue;
    const s = 0.22 + rand() * 0.14;
    pads.push({ x, y: -0.215, z, sx: s, sy: 1, sz: s, ry: rand() * 6, color: rand() < 0.5 ? 0x3e8948 : 0x4fa83f });
    if (rand() < 0.35) flowers.push({ x: x + 0.05, y: -0.17, z, sx: 1.4, sy: 1.4, sz: 1.4, color: rand() < 0.6 ? 0xffc0d9 : 0xffffff });
  }
  // ใบบัว = จานกลมแบนแหว่งหนึ่งช่อง (thetaLength ไม่ครบวง)
  instanced(scene, new THREE.CylinderGeometry(1, 1, 0.02, 14, 1, false, 0.4, Math.PI * 2 - 0.4), pads, { shadow: false });
  if (flowers.length) instanced(scene, new THREE.IcosahedronGeometry(0.055, 0).scale(1, 0.7, 1), flowers, { shadow: false });

  return { count: pebbles.length + mush.length + reeds.length + pads.length };
}
