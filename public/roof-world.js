// ดาดฟ้ากลางเมือง (Man เลือก 12-24): ชานไม้ จอหนังใต้ซุ้มเลื้อย สวนกระถาง ไฟราว กับเมืองทั้งเมืองเป็นฉากหลัง
// ตำแหน่งของทุกชิ้นที่ชนหรือนั่งได้อยู่ใน roof-land.js ที่นี่มีแต่ภาพ
import * as THREE from 'three';
import { buildCat } from './lounge-cat.js';
import { createContacts } from './lounge-contact.js';
import { SEATS } from './lounge-maps.js';
import { beanbagGeometry, rugTexture } from './lounge-stage.js';
import { rng } from './lounge-terrain.js';
import {
  BEANBAGS, BEDS, BENCH, CAT, COOLERS, DECK, HOUSE, LINE, PERGOLA, POLES, POTS, RECORD, ROOF, RUG, SOFAS, SPEAKERS, TABLE, TREE,
} from './roof-land.js';
import { cityMaps, createRoofKit } from './roof-kit.js';

const FAR = { street: -18, rail: -4.4, railZ: -26 };
const span = (a, b) => [b - a, (a + b) / 2];

// ---------- พื้น ขอบตึก ----------
function buildFloor(k, root) {
  const { box, cyl, tube, mat } = k;
  const wall = mat(0xe2d6c5, 'plaster', 0.25), cap = mat(0x9d8f80), iron = mat(0x35302d);
  const [w, cx] = span(ROOF.x0, ROOF.x1), [d, cz] = span(ROOF.z0, ROOF.z1);
  box(w + 0.6, 18, d + 0.6, mat(0xc2b3a0, 'plaster', 0.18), cx, -9.03, cz);
  // ขอบด้านหน้าเตี้ยกว่า กล้องที่ถอยออกไปจะได้ไม่โดนบัง
  for (const [bw, bd, x, z, tall] of [[w + 0.6, 0.34, cx, ROOF.z1, 0.42], [w + 0.6, 0.34, cx, ROOF.z0, 0.85], [0.34, d, ROOF.x0, cz, 0.85], [0.34, d, ROOF.x1, cz, 0.85]]) {
    box(bw, tall, bd, wall, x, tall / 2, z);
    box(bw + 0.1, 0.09, bd + 0.12, cap, x, tall + 0.03, z);
  }
  for (let i = 0; i < 15; i += 1) cyl(0.025, 0.025, 0.7, iron, ROOF.x0 + 0.3 + i * (w - 0.6) / 14, 1.2, ROOF.z0, 8);
  for (const y of [1.28, 1.54]) tube([[ROOF.x0 + 0.1, y, ROOF.z0], [ROOF.x1 - 0.1, y, ROOF.z0]], 0.024, iron, 2);

  // พื้นสองชั้นแยกจากก้อนรวม เพราะต้องใช้รับการแตะเดิน
  const plane = (pw, pd, material, x, y, z) => {
    const geo = new THREE.PlaneGeometry(pw, pd).rotateX(-Math.PI / 2), uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * pw, uv.getY(i) * pd);
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    root.add(mesh);
    return mesh;
  };
  const [dw, dx] = span(DECK.x0, DECK.x1), [dd, dz] = span(DECK.z0, DECK.z1), wood = mat(0xffffff, 'wood', 0.42);
  box(dw, DECK.h - 0.01, dd, wood, dx, (DECK.h - 0.01) / 2, dz);
  const rug = new THREE.Mesh(new THREE.CircleGeometry(RUG.r, 72).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: rugTexture(['#3f6076', '#e8d5b3', '#b8603f']), roughness: 1 }));
  rug.position.set(RUG.x, DECK.h + 0.015, RUG.z);
  rug.receiveShadow = true;
  root.add(rug);
  cyl(RUG.r + 0.02, RUG.r + 0.03, 0.013, mat(0xe2cfae), RUG.x, DECK.h + 0.007, RUG.z, 72);
  return [plane(w, d, mat(0xc9c0b4, 'pave', 0.36), cx, 0, cz), plane(dw, dd, wood, dx, DECK.h, dz), rug];
}

// ---------- ซุ้มเลื้อยกับกรอบจอ ----------
function buildPergola(k) {
  const { box, mat, foliage } = k, wood = mat(0xffffff, 'wood', 0.42), { x: px, front, back, top } = PERGOLA;
  for (const x of [-px, px]) for (const z of [front, back]) box(0.2, top, 0.2, wood, x, top / 2, z);
  for (const z of [front, back]) box(px * 2 + 1, 0.2, 0.15, wood, 0, top + 0.06, z);
  for (let i = 0; i < 12; i += 1) box(0.08, 0.15, front - back + 0.7, wood, -px + i * px * 2 / 11, top + 0.22, (front + back) / 2);
  // กรอบจอ: จอ 4.44 × 2.5 ม. ที่ y 0.45–2.95 คือ MV ใน lounge.js ห้ามขยับ
  box(4.68, 2.74, 0.12, mat(0x2a2523), 0, 1.7, -6.33);
  const mid = (front + back) / 2 - 0.12;
  foliage(0x6d8a4a, 0.26, Array.from({ length: 13 }, (_, i) => [-px + i * px * 2 / 12, top + 0.42 + 0.1 * Math.sin(i), mid + 0.3 * Math.sin(i * 1.7), 0.52, 0.55]), 78, 8);
  foliage(0xd58aa2, 0.15, Array.from({ length: 9 }, (_, i) => [-px + 0.2 + i * px / 4.2, top + 0.42, mid + 0.35 + 0.15 * Math.sin(i * 2), 0.36, 0.6]), 34, 9);
  foliage(0x6d8a4a, 0.22, [[-px, 2.7, front, 0.36, 1.6], [px, 2.6, front, 0.38, 1.8], [-px, 1.7, front, 0.24, 2.2]], 78, 5);
}

// ลำโพงแยกจากก้อนรวม เพราะ lounge.js ขยายดอกกับตู้ตามจังหวะเพลง
function buildSpeaker(k, root, { x, z, ry }) {
  const g = new THREE.Group(), part = (geo, material, px, py, pz, parent = g) => {
    const m = new THREE.Mesh(geo, material);
    m.position.set(px, py, pz);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
  };
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  part(new THREE.BoxGeometry(0.78, 1.42, 0.62), k.mat(0x7a5238), 0, 0.72, 0);
  part(new THREE.BoxGeometry(0.68, 1.3, 0.04), k.mat(0x2a2523), 0, 0.72, 0.31);
  const cone = new THREE.Group();
  cone.position.set(0, 0.48, 0.34);
  for (const [y, r] of [[0, 0.25], [0.6, 0.13]]) {
    part(new THREE.CylinderGeometry(r, r, 0.03, 32).rotateX(Math.PI / 2), k.mat(0x151313), 0, y, 0, cone);
    part(new THREE.TorusGeometry(r, 0.02, 8, 36), k.mat(0xbfa58a), 0, y, 0.012, cone);
    part(new THREE.SphereGeometry(r * 0.34, 16, 10).scale(1, 1, 0.4), k.mat(0x4a4340), 0, y, 0.012, cone);
  }
  g.add(cone);
  root.add(g);
  return { cone, box: g };
}

// ---------- ที่นั่งและของกลางชาน ----------
function buildSofa(k, { x, z, ry, tone }) {
  const { box, mat } = k, wood = mat(0xffffff, 'wood', 0.42), cloth = mat(tone ? 0xc9d2cb : 0xe9e0d0, '', 1, { roughness: 1 });
  k.at(x, DECK.h, z, ry, () => {
    for (let i = 0; i < 5; i += 1) box(2.6, 0.06, 0.2, wood, 0, 0.18, -0.44 + i * 0.23);
    for (const u of [-1, 0, 1]) box(0.14, 0.15, 1.1, wood, u, 0.075, 0);
    for (const s of [-0.64, 0.64]) {
      box(1.24, 0.21, 1.08, cloth, s, 0.3, 0.02, { round: 0.08 });
      box(1.22, 0.56, 0.24, cloth, s, 0.62, -0.46, { rx: -0.14, round: 0.09 });
    }
    box(0.5, 0.5, 0.17, mat(0xe0b368, '', 1, { roughness: 1 }), -0.98, 0.62, -0.24, { rx: -0.25, ry: 0.2, round: 0.07 });
    box(0.48, 0.48, 0.17, mat(0xb8553c, '', 1, { roughness: 1 }), 1, 0.61, -0.24, { rx: -0.25, ry: -0.25, round: 0.07 });
  });
}

function buildRecordTable(k, root) {
  const { cyl, add, mat } = k, { x, z, r } = RECORD, y = DECK.h;
  cyl(r + 0.1, r + 0.15, 0.16, mat(0x8a6248, 'wood', 0.6), x, y + 0.08, z, 64);
  const disc = new THREE.Group();
  disc.position.set(x, y + 0.18, z);
  const put = (geo, color, h, rough) => {
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: rough }));
    m.position.y = h;
    m.receiveShadow = true;
    disc.add(m);
  };
  put(new THREE.CylinderGeometry(r, r, 0.04, 72), 0x272124, 0, 0.38);
  for (let i = 0; i < 9; i += 1) put(new THREE.RingGeometry(r * (0.42 + i * 0.06), r * (0.427 + i * 0.06), 72).rotateX(-Math.PI / 2), 0x4b4245, 0.022, 0.3);
  put(new THREE.CylinderGeometry(r * 0.34, r * 0.34, 0.02, 48), 0xb0341d, 0.018, 0.8);
  put(new THREE.CylinderGeometry(r * 0.04, r * 0.04, 0.03, 16), 0xf0e4d2, 0.024, 0.8);
  // จุดบนป้ายทำให้เห็นว่าแผ่นกำลังหมุน
  const mark = new THREE.Mesh(new THREE.CircleGeometry(r * 0.05, 20).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xf0e4d2 }));
  mark.position.set(r * 0.22, 0.03, 0);
  disc.add(mark);
  root.add(disc);
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.12, 12), mat(0xbfa58a, '', 1, { metalness: 0.5, roughness: 0.4 }), x + r + 0.02, y + 0.21, z - 0.5);
  k.tube([[x + r + 0.02, y + 0.27, z - 0.5], [x + r * 0.9, y + 0.28, z - 0.1], [x + r * 0.62, y + 0.23, z + 0.2]], 0.018, mat(0xbfa58a, '', 1, { metalness: 0.5, roughness: 0.4 }), 14);
  return disc;
}

function buildSeating(k, root) {
  const { box, cyl, mat } = k, wood = mat(0xffffff, 'wood', 0.42), iron = mat(0x35302d);
  for (const s of SOFAS) buildSofa(k, s);
  const bag = beanbagGeometry();
  for (const b of BEANBAGS) k.add(bag, mat(b.tone ? 0x5e7468 : 0xb8694a, '', 1, { roughness: 1 }), b.x, DECK.h, b.z, 0, b.ry);
  const y = DECK.h;
  cyl(TABLE.r, TABLE.r, 0.06, mat(0x8a5f42), TABLE.x, y + 0.42, TABLE.z, 40);
  cyl(0.06, 0.2, 0.4, mat(0x2f2927), TABLE.x, y + 0.2, TABLE.z);
  for (const [a, color] of [[0.4, 0xf0e4d2], [3.4, 0xb85a3e]]) {
    const cx = TABLE.x + Math.cos(a) * 0.25, cz = TABLE.z + Math.sin(a) * 0.25;
    cyl(0.062, 0.052, 0.12, mat(color), cx, y + 0.51, cz);
    cyl(0.052, 0.052, 0.008, mat(0x5a3a28), cx, y + 0.568, cz);
  }
  k.at(BENCH.x, 0, BENCH.z, BENCH.ry, () => {
    for (let i = 0; i < 3; i += 1) box(1.9, 0.06, 0.16, wood, 0, 0.39, -0.17 + i * 0.18);
    for (let i = 0; i < 2; i += 1) box(1.9, 0.16, 0.05, wood, 0, 0.62 + i * 0.21, -0.32 - i * 0.05, { rx: -0.15 });
    for (const s of [-0.8, 0.8]) {
      box(0.06, 0.38, 0.5, iron, s, 0.19, 0);
      box(0.06, 0.6, 0.05, iron, s, 0.64, -0.36, { rx: -0.15 });
    }
  });
  return buildRecordTable(k, root);
}

// ---------- ของรอบดาดฟ้า ----------
function buildHouse(k) {
  const { box, cyl, add, mat, glow } = k, wall = mat(0xe2d6c5, 'plaster', 0.25), trim = mat(0xf0e8da), iron = mat(0x35302d);
  k.at(HOUSE.x, 0, HOUSE.z, 0, () => {
    const { w, d, h } = HOUSE, z = d / 2;
    box(w, h, d, wall, 0, h / 2, 0);
    box(w + 0.4, 0.17, d + 0.4, mat(0x9d8f80), 0, h + 0.07, 0);
    box(1.3, 2.4, 0.1, trim, 0.75, 1.2, z);
    box(1.12, 2.26, 0.08, mat(0x2f6d6a), 0.75, 1.13, z + 0.04);
    add(new THREE.SphereGeometry(0.045, 14, 10), mat(0xd0a55c, '', 1, { metalness: 0.6, roughness: 0.35 }), 0.32, 1.15, z + 0.12);
    box(0.98, 0.86, 0.05, glow(0xffc27a, 0.02, 1.3, 0x6f8791), -0.95, 1.8, z + 0.01);
    box(0.05, 0.9, 0.06, trim, -0.95, 1.8, z + 0.04);
    for (const s of [-1, 1]) box(0.07, 1, 0.09, trim, -0.95 + s * 0.52, 1.8, z + 0.03);
    for (const s of [-1, 1]) box(1.12, 0.07, 0.09, trim, -0.95, 1.8 + s * 0.46, z + 0.03);
    box(1.8, 0.07, 0.86, mat(0xb8553c), 0.75, 2.68, z + 0.36, { rx: 0.25 });
    // ถังน้ำไม้บนหลังคา
    cyl(1.15, 1.15, 1.8, mat(0xb98a5e, 'wood', 1), -0.2, h + 1.5, -0.2, 28);
    add(new THREE.ConeGeometry(1.32, 0.6, 28), mat(0x6b5a50), -0.2, h + 2.7, -0.2);
    for (const y of [0.85, 1.5, 2.1]) add(new THREE.TorusGeometry(1.16, 0.03, 6, 40).rotateX(Math.PI / 2), iron, -0.2, h + y, -0.2);
    for (const a of [-1, 1]) for (const b of [-1, 1]) box(0.12, 0.6, 0.12, iron, -0.2 + a * 0.72, h + 0.36, -0.2 + b * 0.72);
  });
}

function buildLaundry(k) {
  const { box, cyl, tube, add, mat } = k, iron = mat(0x35302d), { half } = LINE, top = 2.72;
  k.at(LINE.x, 0, LINE.z, LINE.ry, () => {
    for (const x of [-half, half]) {
      cyl(0.045, 0.06, 2.8, iron, x, 1.4, 0, 10);
      box(0.06, 0.06, 0.85, iron, x, top, 0);
    }
    for (const z of [-0.34, 0.34]) tube([[-half, top + 0.02, z], [0, top - 0.12, z], [half, top + 0.02, z]], 0.011, iron, 12);
    for (const [x, w, h, color, z] of [[-1.15, 1.08, 1.45, 0xf0e8da, 0.34], [0.05, 0.84, 1, 0x7fa3a0, 0.34], [1.15, 0.96, 1.26, 0xe0a26a, 0.34], [0.35, 1.55, 1.3, 0xc97a6a, -0.34]]) {
      const geo = new THREE.PlaneGeometry(w, h, 10, 10), p = geo.attributes.position;
      for (let i = 0; i < p.count; i += 1) p.setZ(i, 0.06 * Math.sin(p.getX(i) * 7.5 + 1) * (0.5 - p.getY(i) / h));
      geo.computeVertexNormals();
      add(geo, mat(color, '', 1, { side: THREE.DoubleSide, roughness: 1 }), x, top - 0.12 - h / 2, z);
    }
  });
}

function buildGarden(k) {
  const { box, cyl, add, mat, foliage } = k, wood = mat(0xffffff, 'wood', 0.42), soil = mat(0x4a382b), iron = mat(0x35302d);
  BEDS.forEach(({ x, z, w, d }, i) => {
    box(w, 0.56, d, wood, x, 0.28, z);
    box(w - 0.14, 0.02, d - 0.14, soil, x, 0.565, z);
    foliage(i ? 0x68884a : 0x7a9450, 0.22, Array.from({ length: 5 }, (_, n) => [x - w * 0.38 + n * w * 0.19, 0.8 + 0.1 * (n % 2), z, 0.34, 1.1]), 78, 21 + i);
    foliage(0xd9503c, 0.11, [[x - 0.5, 0.92, z + 0.25, 0.26], [x + 0.6, 0.9, z + 0.25, 0.26]], 12, 7 + i);
  });
  POTS.forEach(([x, z, r, color, leaf, tall], i) => {
    const clay = mat(color);
    cyl(r, r * 0.74, r * 1.5, clay, x, r * 0.75, z, 24);
    cyl(r * 1.08, r * 1.08, r * 0.22, clay, x, r * 1.45, z, 24);
    cyl(r * 0.9, r * 0.9, 0.02, soil, x, r * 1.55, z);
    foliage(leaf, r * 0.68, [[x, r * (1.9 + tall), z, r * 1.25, tall]], 92, 3 + i);
  });
  box(TREE.w, 0.7, TREE.w, wood, TREE.x, 0.35, TREE.z);
  box(TREE.w - 0.16, 0.02, TREE.w - 0.16, soil, TREE.x, 0.705, TREE.z);
  k.at(TREE.x, 0.7, TREE.z, 0.6, () => {
    const bark = mat(0x6d5342), h = 1.9;
    k.tube([[0, 0, 0], [0.06, h * 0.35, 0.03], [-0.05, h * 0.7, 0], [0.02, h, 0]], 0.09, bark);
    for (const [a, from] of [[0.6, 0.62], [2.9, 0.7], [4.6, 0.56]]) k.tube([[0, h * from, 0], [Math.cos(a) * 0.5, h * (from + 0.16), Math.sin(a) * 0.5]], 0.045, bark, 6);
    foliage(0x6f8c4c, 0.27, [[0, h + 0.35, 0, 0.95], [0.7, h, 0.1, 0.65], [-0.66, h + 0.05, -0.2, 0.68], [0.1, h - 0.05, 0.68, 0.6], [-0.1, h + 0.05, -0.7, 0.6]], 96, 9);
  });
  for (const { x, z } of COOLERS) k.at(x, 0, z, Math.PI / 2, () => {
    box(1.28, 0.94, 0.54, mat(0xe3ded6), 0, 0.6, 0);
    for (let i = 1; i < 5; i += 1) add(new THREE.TorusGeometry(0.083 * i, i === 4 ? 0.022 : 0.01, 6, 30), iron, -0.15, 0.61, 0.28);
    box(1.15, 0.13, 0.38, iron, 0, 0.065, 0);
  });
}

function buildLights(k) {
  const { cyl, mat, string, lamp } = k, iron = mat(0x35302d), [left, right] = POLES, top = 3.35;
  for (const { x, z } of POLES) {
    cyl(0.05, 0.07, top + 0.05, iron, x, top / 2, z, 10);
    cyl(0.24, 0.3, 0.2, mat(0x9d8f80), x, 0.1, z);
  }
  const a = [-PERGOLA.x, PERGOLA.top + 0.1, PERGOLA.front], b = [PERGOLA.x, PERGOLA.top + 0.1, PERGOLA.front], c = [left.x, top, left.z], d = [right.x, top, right.z];
  // ขึงเฉพาะสองข้าง เพราะกล้องมองลงมาแล้วสายด้านหน้าจะพาดจอหนังกับตัวละคร
  string(a, c, 0.4, 17);
  string(b, d, 0.4, 17);
  lamp(-3.4, 2.9, 1.8, 15, 10);
  lamp(3.4, 2.9, 1.8, 15, 10);
  lamp(HOUSE.x + 0.75, 2.5, HOUSE.z + HOUSE.d / 2 + 1, 7, 6);
}

// ---------- เมืองรอบตึก ----------
function buildCity(root, k) {
  const { day, night } = cityMaps(), rand = rng(41), count = 230;
  const material = new THREE.MeshStandardMaterial({ map: day, emissiveMap: night, emissive: 0xffffff, roughness: 0.85 });
  // หน้าต่างต้องใหญ่เท่ากันทุกตึก จึงคิดลายซ้ำจากขนาดตึกแต่ละหลัง แทนการยืดภาพเดียวเต็มผนัง
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
      vec3 size = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
      vec2 tile = vec2(max(1.0, floor((abs(normal.x) > 0.5 ? size.z : size.x) / 5.4)), max(1.0, floor(size.y / 14.0)));
      vec2 cityUv = abs(normal.y) > 0.5 ? vec2(0.01) : uv * tile + fract(instanceMatrix[3].xz * 0.37);
      vMapUv = cityUv; vEmissiveMapUv = cityUv;`);
  };
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), material, count), o = new THREE.Object3D(), color = new THREE.Color();
  const tones = [0xd8cbbb, 0xc7b3a0, 0xb9c0c2, 0xe0d2bd, 0xc79a80, 0xa9b3b0, 0xd7c6c0];
  for (let i = 0; i < count; i += 1) {
    const a = rand() * Math.PI * 2, dist = 42 + rand() ** 1.1 * 120, front = Math.sin(a) > 0.45;
    const h = (front ? 8 + rand() * 6 : 10 + rand() * 12 + (rand() > 0.8 ? rand() * 24 : 0)) + dist * 0.07;
    o.position.set(Math.cos(a) * dist, FAR.street + h / 2, Math.sin(a) * dist);
    o.scale.set(6 + rand() * 6, h, 6 + rand() * 6);
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
    mesh.setColorAt(i, color.set(tones[i % 7]).multiplyScalar(0.88 + rand() * 0.2));
  }
  mesh.frustumCulled = false;
  root.add(mesh);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(230, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x77786f, roughness: 1 }));
  ground.position.y = FAR.street;
  root.add(ground);
  // รางกับรถไฟฟ้าที่วิ่งผ่านหลังตึกช้า ๆ
  const concrete = k.mat(0xa9a49c);
  k.box(200, 0.6, 2.1, concrete, 0, FAR.rail, FAR.railZ);
  for (let i = 0; i < 13; i += 1) k.box(1.1, 13, 1.1, concrete, -90 + i * 15, FAR.rail - 6.8, FAR.railZ);
  return material;
}

function buildTrain(root) {
  const train = new THREE.Group(), kit = createRoofKit(train);
  for (let i = 0; i < 4; i += 1) {
    const x = i * 7.5;
    kit.box(7.3, 1.95, 1.8, kit.mat(0xe9e4dc), x, 0, 0, { round: 0.08 });
    kit.box(7.32, 0.2, 1.83, kit.mat(0xb8553c), x, -0.65, 0, { round: 0.01 });
    for (let n = 0; n < 5; n += 1) kit.box(1, 0.72, 1.83, kit.glow(0xffd59a, 0.05, 1.8, 0x5d7480), x - 2.7 + n * 1.35, 0.24, 0, { round: 0.01 });
  }
  kit.finish();
  train.position.set(0, FAR.rail + 1.35, FAR.railZ);
  root.add(train);
  return { train, kit };
}

function addSeatHits(root) {
  const hidden = new THREE.MeshBasicMaterial({ visible: false }), geo = new THREE.CylinderGeometry(0.5, 0.5, 0.9, 10);
  return SEATS.flatMap((seat, index) => {
    if (seat.map !== 'roof') return [];
    const mesh = new THREE.Mesh(geo, hidden);
    mesh.position.set(seat.x, seat.y + 0.45, seat.z);
    mesh.userData.seat = index;
    root.add(mesh);
    return [mesh];
  });
}

export function buildRoof(scene) {
  const root = new THREE.Group(), k = createRoofKit(root);
  root.name = 'Roof';
  const floor = buildFloor(k, root);
  buildPergola(k);
  const speakers = SPEAKERS.map((s) => buildSpeaker(k, root, s));
  const record = buildSeating(k, root);
  buildHouse(k);
  buildLaundry(k);
  buildGarden(k);
  buildLights(k);
  const city = buildCity(root, k), { train, kit: trainKit } = buildTrain(root);
  k.finish();
  const cat = buildCat();
  cat.root.position.set(CAT.x, DECK.h, CAT.z);
  cat.root.rotation.y = CAT.ry;
  root.add(cat.root);
  const contacts = createContacts(root);
  for (const s of SOFAS) contacts.still(s.x, DECK.h + 0.02, s.z, 2, 3.4, true);
  for (const b of [...BEANBAGS, CAT, TABLE]) contacts.still(b.x, DECK.h + 0.02, b.z, 1.5, 1.5, true);
  const seatHits = addSeatHits(root);
  scene.add(root);
  let time = 0;
  return {
    root, floor, seatHits, speakers,
    quality: (q) => k.quality(q),
    update(dt, { night, music, calm }) {
      time = (time + dt * (calm ? 0.45 : 1)) % 3600;
      k.light(night, time);
      trainKit.light(night, time);
      city.emissiveIntensity = night * 0.8;
      train.position.x = ((time * 4.2) % 240) - 135;
      if (music) record.rotation.y -= dt * (calm ? 0.6 : 1.8);
      cat.update(dt);
    },
  };
}
