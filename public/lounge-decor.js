// ของประดับธรรมชาติชั้นที่สอง (แค่ภาพ ไม่ชน ไม่แตะ blocks): ทำให้ลานไม่ดูเรียบ/สุ่มกระจายเท่ากันทั้งลาน
// หลักคิด: ธรรมชาติจริง "จับกลุ่ม" และ "เกาะขอบ" → พุ่มไม้/หญ้าสูงขึ้นเป็นหย่อมตาม noise, หญ้าขึ้นริมขั้นดินและริมทางเดิน,
// ดอกไม้บานเป็นแปลงสีเดียว, เห็ดอยู่โคนต้นไม้, กกกับใบบัวอยู่ริมสระ · ทุกอย่างเตี้ยกว่าเข่า เดินทะลุแล้วไม่ดูแปลก
// ทุกชนิดเป็น InstancedMesh เดียวต่อรูปทรง → เพิ่มของหลายร้อยชิ้นแต่ draw call เพิ่มแค่ไม่กี่ครั้ง
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cellAt, groundAt, HALF_X, HALF_Z, inRect, noise2, onPath, POND } from './lounge-terrain.js';

const BUSH = [0x2f7a3e, 0x3e8948, 0x4fa83f, 0x265c42];
const TALL = [0x5fb84a, 0x6dc455, 0x8fbf4a, 0x4fa83f];
const BLOOM = [0xe43b44, 0xfee761, 0xffffff, 0xb55088, 0xf77622, 0x8b9bf0];
const PEBBLE = [0xc2b59b, 0xa89a80, 0xd4c8ae, 0x8b9bb4];
const MUSH = [0xe43b44, 0xf77622, 0xead4aa];

const pick = (list, rand) => list[Math.floor(rand() * list.length)];

// ใบหญ้าสูงเรียว 7 ใบ (หญ้าขึ้นรก) · ต่างจากกอหญ้าเตี้ยใน lounge-world ตรงที่สูงและเอนมากกว่า
function tallGrassGeometry() {
  const blades = [];
  for (let k = 0; k < 7; k += 1) {
    const g = new THREE.ConeGeometry(0.035, 0.5 + (k % 3) * 0.14, 3, 1, true); // ไม่ปิดก้น (มองไม่เห็นอยู่แล้ว) สามเหลี่ยมลดครึ่ง
    g.translate(0, 0.25 + (k % 3) * 0.07, 0);
    g.rotateZ(0.18 + (k % 4) * 0.1);
    g.rotateY((k / 7) * Math.PI * 2 + k);
    blades.push(g);
  }
  return mergeGeometries(blades);
}

// ดอกไม้แปลง: เกสร + 5 กลีบจากทรงแปดหน้าแบนๆ → 48 สามเหลี่ยม (ดอกแบบทรงกลมของลานเดิม ~216 ต่อดอก แพงเกินถ้าปลูกเป็นร้อย)
function bloomGeometry() {
  const parts = [new THREE.OctahedronGeometry(0.03, 0)];
  for (let k = 0; k < 5; k += 1) {
    const a = (k / 5) * Math.PI * 2;
    parts.push(new THREE.OctahedronGeometry(0.045, 0).scale(1, 0.3, 0.6).rotateY(-a).translate(Math.cos(a) * 0.05, 0, Math.sin(a) * 0.05));
  }
  return mergeGeometries(parts);
}

// เห็ด: ก้านทรงกระบอก + หมวกครึ่งทรงกลม (ทั้งดอกสีเดียวตาม instance · ก้านสีอ่อนใส่ไม่ได้ ยอมแลกกับ draw call เดียว)
function mushroomGeometry() {
  const stem = new THREE.CylinderGeometry(0.025, 0.035, 0.12, 6).translate(0, 0.06, 0);
  const cap = new THREE.SphereGeometry(0.07, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.7, 1).translate(0, 0.11, 0);
  return mergeGeometries([stem, cap]);
}

// กก: ก้านยาว + หัวกกสีน้ำตาลทรงไส้กรอก (รวมเป็นชิ้นเดียว สีตามก้าน)
function reedGeometry() {
  const stem = new THREE.CylinderGeometry(0.012, 0.016, 0.9, 4).translate(0, 0.45, 0);
  const head = new THREE.CapsuleGeometry(0.03, 0.12, 2, 6).translate(0, 0.82, 0);
  return mergeGeometries([stem, head]);
}

// ช่องนี้ "ต่ำกว่า" ช่องข้างๆ ด้านไหน → คืนรายการขอบที่มีผนังดินโผล่ (ไว้ปลูกหญ้าริมขั้น)
function lowerEdges(ix, iz) {
  const h = cellAt(ix, iz).level;
  const out = [];
  for (const [dx, dz] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
    if (cellAt(ix + dx, iz + dz).level > h) out.push([dx, dz]);
  }
  return out;
}

/**
 * @param {THREE.Scene} scene
 * @param {{ rand: () => number, instanced: Function, free: (x:number,z:number,pad:number)=>boolean,
 *           grassy: (x:number,z:number)=>boolean, trees: {x:number,z:number}[] }} env
 */
export function buildDecor(scene, { rand, instanced, free, grassy, trees }) {
  const nearTree = (x, z, d) => trees.some((t) => Math.hypot(t.x - x, t.z - z) < d);
  const randomSpot = (margin) => [(rand() * 2 - 1) * (HALF_X - margin), (rand() * 2 - 1) * (HALF_Z - margin)];

  // ---------- พุ่มไม้เตี้ย: จับกลุ่มตาม noise (หย่อมรก/หย่อมโล่ง) + โคนต้นไม้ ----------
  const bushes = [];
  const addBush = (x, z, size) => {
    const base = groundAt(x, z);
    const color = pick(BUSH, rand);
    const n = 2 + Math.floor(rand() * 3);
    for (let k = 0; k < n; k += 1) {
      const a = rand() * Math.PI * 2;
      const r = size * (0.45 + rand() * 0.35);
      const d = k === 0 ? 0 : size * 0.5;
      bushes.push({ x: x + Math.cos(a) * d, y: base + r * 0.45, z: z + Math.sin(a) * d, sx: r, sy: r * 0.75, sz: r, ry: rand() * 6, color: k === 0 ? color : pick(BUSH, rand) });
    }
  };
  for (let i = 0, made = 0; made < 70 && i < 900; i += 1) {
    const [x, z] = randomSpot(1.2);
    if (!free(x, z, 0.3) || !grassy(x, z) || nearTree(x, z, 0.9)) continue;
    if (noise2(x, z, 6, 11) < 0.55 && !nearTree(x, z, 2.2)) continue; // นอกหย่อมรกและไม่ใกล้ต้นไม้ → เว้นโล่ง
    addBush(x, z, 0.35 + rand() * 0.25);
    made += 1;
  }
  instanced(scene, new THREE.IcosahedronGeometry(1, 1), bushes, { receive: true });

  // ---------- หญ้าสูง: หย่อมใหญ่ตาม noise + ริมขั้นดิน (หญ้าเกาะขอบผนัง ลบเส้นตรงแข็งๆ ของขั้นบันได) ----------
  const tall = [];
  const addTall = (x, z, s) => tall.push({ x, y: groundAt(x, z), z, sx: s, sy: s * (0.8 + rand() * 0.5), sz: s, ry: rand() * 6, rz: (rand() - 0.5) * 0.2, color: pick(TALL, rand) });
  for (let i = 0, made = 0; made < 260 && i < 2600; i += 1) {
    const [x, z] = randomSpot(0.8);
    if (!free(x, z, 0) || !grassy(x, z)) continue;
    if (noise2(x, z, 4.5, 21) < 0.6) continue;
    addTall(x, z, 0.7 + rand() * 0.5);
    made += 1;
  }
  for (let ix = -HALF_X; ix < HALF_X; ix += 1) {
    for (let iz = -HALF_Z; iz < HALF_Z; iz += 1) {
      for (const [dx, dz] of lowerEdges(ix, iz)) {
        // จุดเกาะโคนผนัง (ฝั่งช่องที่ต่ำ) 1-2 กอต่อด้าน
        const count = rand() < 0.35 ? 0 : 1; // ไม่ต้องทุกด้าน เว้นบ้างจะดูเป็นธรรมชาติกว่าเรียงแถว
        for (let k = 0; k < count; k += 1) {
          const t = rand();
          const x = ix + 0.5 + dx * 0.38 + (dz ? t - 0.5 : 0);
          const z = iz + 0.5 + dz * 0.38 + (dx ? t - 0.5 : 0);
          if (!free(x, z, 0) || !grassy(x, z)) continue;
          addTall(x, z, 0.55 + rand() * 0.4);
        }
      }
    }
  }
  instanced(scene, tallGrassGeometry(), tall, { shadow: false });

  // ---------- แปลงดอกไม้: จุดศูนย์กลางแปลง → ดอกสีเดียวกันกระจุกรอบๆ (แทนดอกสุ่มสีกระจายเท่ากันทั้งลาน) ----------
  const stems = [];
  const heads = [];
  for (let p = 0, beds = 0; beds < 16 && p < 300; p += 1) {
    const [cx, cz] = randomSpot(2);
    if (!free(cx, cz, 0.5) || !grassy(cx, cz) || nearTree(cx, cz, 1.4)) continue;
    beds += 1;
    const color = pick(BLOOM, rand);
    const accent = pick(BLOOM, rand); // แซมสีที่สองประปราย
    const n = 10 + Math.floor(rand() * 12);
    for (let k = 0; k < n; k += 1) {
      const a = rand() * Math.PI * 2;
      const d = Math.sqrt(rand()) * (0.7 + rand() * 0.5);
      const x = cx + Math.cos(a) * d;
      const z = cz + Math.sin(a) * d;
      if (!free(x, z, 0) || !grassy(x, z)) continue;
      const base = groundAt(x, z);
      const h = 0.16 + rand() * 0.16;
      stems.push({ x, y: base + h / 2, z, sy: h, color: 0x2f6b39 });
      heads.push({ x, y: base + h, z, sx: 1.2, sy: 1.2, sz: 1.2, rx: (rand() - 0.5) * 0.5, ry: rand() * 6, color: rand() < 0.15 ? accent : color });
    }
  }
  instanced(scene, new THREE.CylinderGeometry(0.01, 0.014, 1, 4), stems, { shadow: false });
  instanced(scene, bloomGeometry(), heads, { shadow: false });

  // ---------- หินฝังริมทางเดิน + กรวด: ขอบทางไม่เป็นเส้นตรง ----------
  const pebbles = [];
  for (let i = 0; pebbles.length < 170 && i < 2500; i += 1) {
    const [x, z] = randomSpot(0.5);
    if (!onPath(x, z) || inRect(x, z, POND, 0.4)) continue; // ทางเส้นขวางตัดผ่านสระ → ไม่ให้หินลอยน้ำ
    // หนาแน่นริมทาง บางตรงกลาง (ตรงกลางคือที่คนเดินจนหินหลุด)
    const edge = Math.min(Math.abs(Math.abs(x) - 1.2), Math.abs(Math.abs(z - 9) - 1.2));
    if (edge > 0.45 && rand() < 0.8) continue;
    const big = edge < 0.35 && rand() < 0.35;
    const s = big ? 0.22 + rand() * 0.14 : 0.06 + rand() * 0.07;
    pebbles.push({ x, y: groundAt(x, z) + s * 0.12, z, sx: s * 1.4, sy: s * 0.4, sz: s, rx: rand() * 0.3, ry: rand() * 6, color: pick(PEBBLE, rand) });
  }
  instanced(scene, new THREE.DodecahedronGeometry(1, 0), pebbles, { flat: true, shadow: false });

  // ---------- เห็ดโคนต้นไม้ (เฉพาะบางต้น จะได้ไม่ดูเป็นแพทเทิร์น) ----------
  const mush = [];
  for (const t of trees) {
    if (rand() < 0.55) continue;
    const base = groundAt(t.x, t.z);
    const color = pick(MUSH, rand);
    const n = 2 + Math.floor(rand() * 4);
    const a0 = rand() * Math.PI * 2;
    for (let k = 0; k < n; k += 1) {
      const a = a0 + (rand() - 0.5) * 1.2;
      const d = 0.4 + rand() * 0.35;
      const s = 0.7 + rand() * 0.8;
      mush.push({ x: t.x + Math.cos(a) * d, y: base, z: t.z + Math.sin(a) * d, sx: s, sy: s, sz: s, rz: (rand() - 0.5) * 0.3, color });
    }
  }
  instanced(scene, mushroomGeometry(), mush, { shadow: false });

  // ---------- สระ: กกขึ้นริมน้ำเป็นกระจุก + ใบบัวลอยน้ำ ----------
  const reeds = [];
  const reedClump = (x, z) => {
    for (let k = 0; k < 5 + Math.floor(rand() * 5); k += 1) {
      const s = 0.7 + rand() * 0.5;
      reeds.push({ x: x + (rand() - 0.5) * 0.6, y: -0.3, z: z + (rand() - 0.5) * 0.6, sx: 1, sy: s, sz: 1, rx: (rand() - 0.5) * 0.25, rz: (rand() - 0.5) * 0.25, color: pick([0x5fb84a, 0x4fa83f, 0x8fbf4a], rand) });
    }
  };
  for (let x = POND.x0 + 0.5; x < POND.x1; x += 1) {
    if (rand() < 0.45) reedClump(x, POND.z0 + 0.35);
    if (rand() < 0.45) reedClump(x, POND.z1 - 0.35);
  }
  for (let z = POND.z0 + 0.5; z < POND.z1; z += 1) {
    if (rand() < 0.45) reedClump(POND.x0 + 0.35, z);
    if (rand() < 0.45) reedClump(POND.x1 - 0.35, z);
  }
  instanced(scene, reedGeometry(), reeds, { shadow: false });

  const pads = [];
  const flowers = [];
  for (let i = 0; pads.length < 14 && i < 80; i += 1) {
    const x = POND.x0 + 1 + rand() * (POND.x1 - POND.x0 - 2);
    const z = POND.z0 + 1 + rand() * (POND.z1 - POND.z0 - 2);
    if (pads.some((p) => Math.hypot(p.x - x, p.z - z) < 0.7)) continue;
    const s = 0.22 + rand() * 0.14;
    pads.push({ x, y: -0.215, z, sx: s, sy: 1, sz: s, ry: rand() * 6, color: rand() < 0.5 ? 0x3e8948 : 0x4fa83f });
    if (rand() < 0.35) flowers.push({ x: x + 0.05, y: -0.17, z, sx: 1.4, sy: 1.4, sz: 1.4, color: rand() < 0.6 ? 0xffc0d9 : 0xffffff });
  }
  // ใบบัว = จานกลมแบนแหว่งหนึ่งช่อง (thetaLength ไม่ครบวง)
  instanced(scene, new THREE.CylinderGeometry(1, 1, 0.02, 14, 1, false, 0.4, Math.PI * 2 - 0.4), pads, { shadow: false });
  if (flowers.length) instanced(scene, new THREE.IcosahedronGeometry(0.055, 0).scale(1, 0.7, 1), flowers, { shadow: false });

  return { count: bushes.length + tall.length + heads.length + pebbles.length + mush.length + reeds.length + pads.length };
}
