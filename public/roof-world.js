// ดาดฟ้าจำลองบน Times Square สุขุมวิท: ชานไม้ จอหนังใต้ซุ้มเลื้อย สวนกระถาง ไฟราว กับเมืองทั้งเมืองเป็นฉากหลัง
// ตำแหน่งของทุกชิ้นที่ชนหรือนั่งได้อยู่ใน roof-land.js ที่นี่มีแต่ภาพ
import * as THREE from 'three';
import { mergeStatic, sleepWhenHidden } from './lounge-batch.js';
import { buildCat } from './lounge-cat.js';
import { createContacts } from './lounge-contact.js';
import { SEATS } from './lounge-maps.js';
import { beanbagGeometry, rugTexture } from './lounge-stage.js';
import { buildCity } from './roof-city.js';
import { buildGarden, buildHouse, buildLaundry, buildLights, buildScope } from './roof-decor.js';
import { fringe, printed, weaveBump } from './roof-fabric.js';
import { createRoofKit, paint } from './roof-kit.js';
import {
  BEANBAGS, BEDS, BENCH, CAT, COOLERS, CRATE, DECK, PERGOLA, POTS, RECORD, ROOF, RUG, SOFAS, SPEAKERS, TABLE, TREE,
} from './roof-land.js';
import { createPlants } from './roof-plants.js';
import { buildRail } from './roof-rail.js';

const IRON = 0x35302d, OAK = 0xd2b796;
const span = (a, b) => [b - a, (a + b) / 2];

// ---------- พื้น ขอบตึก ----------
export function buildRoofFloor(k, root, landscape) {
  const { box, cyl, tube, mat } = k;
  const wall = mat(0xe2d6c5, 'plaster'), cap = mat(0xb9ad9d, 'concrete'), iron = mat(IRON, 'metal');
  const [w, cx] = span(ROOF.x0, ROOF.x1), [d, cz] = span(ROOF.z0, ROOF.z1);
  // เว้นความหนากระเบื้องเหนือฐานปูนเพื่อไม่ให้สองผิวแย่งกันแสดงผลเมื่อหมุนกล้อง
  const slabBottom = -0.42, slabTop = -0.03;
  box(w + 0.6, slabTop - slabBottom, d + 0.6, cap, cx, (slabBottom + slabTop) / 2, cz);
  // ขอบด้านหน้าเตี้ยกว่า กล้องที่ถอยออกไปจะได้ไม่โดนบัง
  for (const [bw, bd, x, z, tall] of [[w + 0.6, 0.34, cx, ROOF.z1, 0.42], [w + 0.6, 0.34, cx, ROOF.z0, 0.85], [0.34, d, ROOF.x0, cz, 0.85], [0.34, d, ROOF.x1, cz, 0.85]]) {
    box(bw, tall, bd, wall, x, tall / 2, z);
    // ทับหลังเป็นแผ่นปูนต่อกัน มีรอยต่อให้เห็น
    const long = Math.max(bw, bd), n = Math.round(long / 1.4), step = long / n;
    for (let i = 0; i < n; i += 1) { const o = -long / 2 + (i + 0.5) * step, across = bw > bd; box(across ? step - 0.012 : bw + 0.12, 0.1, across ? bd + 0.12 : step - 0.012, cap, x + (across ? o : 0), tall + 0.035, z + (across ? 0 : o), { round: 0.02 }); }
  }
  for (let i = 0; i < 15; i += 1) { const x = ROOF.x0 + 0.3 + i * (w - 0.6) / 14; cyl(0.025, 0.025, 0.7, iron, x, 1.2, ROOF.z0, 10); cyl(0.06, 0.06, 0.02, iron, x, 0.94, ROOF.z0, 12); }
  for (const y of [1.28, 1.54]) tube([[ROOF.x0 + 0.1, y, ROOF.z0], [ROOF.x1 - 0.1, y, ROOF.z0]], 0.024, iron, 2);

  // พื้นสองชั้นแยกจากก้อนรวม เพราะต้องใช้รับการแตะเดิน
  const plane = (pw, pd, material, x, y, z) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(pw, pd).rotateX(-Math.PI / 2), material);
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    root.add(mesh);
    return mesh;
  };
  const [dw, dx] = span(DECK.x0, DECK.x1), [dd, dz] = span(DECK.z0, DECK.z1), tint = (hex, lift) => new THREE.Color(hex).multiplyScalar(lift);
  const boards = landscape.surface('deck', { size: 1.55, axis: 0, bump: 0.016, rough: 0.62, snow: 0, tint: tint(0xd2bfa6, 2.5) });
  const tiles = landscape.surface('tile', { size: 2.4, bump: 0.02, rough: 0.82, snow: 0, tint: tint(0xe6d8c6, 1.45) });
  box(dw - 0.06, DECK.h - 0.03, dd - 0.06, mat(0x3a2f28), dx, (DECK.h - 0.03) / 2, dz);
  for (const s of [-1, 1]) { box(dw + 0.04, 0.15, 0.05, mat(OAK, 'wood'), dx, 0.08, dz + s * dd / 2); box(0.05, 0.15, dd, mat(OAK, 'wood'), dx + s * dw / 2, 0.08, dz); }
  // แถบไฟซ่อนใต้ขอบชาน กลางคืนชานจึงดูลอยจากพื้น
  const strip = k.glow(0xffa657, 0.05, 2, 0xe8c9a0);
  for (const s of [-1, 1]) { box(dw, 0.015, 0.02, strip, dx, 0.02, dz + s * (dd / 2 + 0.03), { round: 0.004 }); box(0.02, 0.015, dd, strip, dx + s * (dw / 2 + 0.03), 0.02, dz, { round: 0.004 }); }
  return [plane(w, d, tiles, cx, 0, cz), plane(dw, dd, boards, dx, DECK.h, dz)];
}

function buildRug(k, root) {
  const { cyl, mat } = k;
  const pile = weaveBump().clone();
  pile.repeat.set(26, 26);
  const rug = new THREE.Mesh(new THREE.CircleGeometry(RUG.r, 96).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: rugTexture(['#3f6076', '#e8d5b3', '#b8603f']), bumpMap: pile, bumpScale: 2.4, roughness: 1 }));
  rug.position.set(RUG.x, DECK.h + 0.015, RUG.z);
  rug.receiveShadow = true;
  root.add(rug);
  cyl(RUG.r + 0.02, RUG.r + 0.03, 0.013, mat(0xe2cfae, 'cloth'), RUG.x, DECK.h + 0.007, RUG.z, 72);
  k.add(fringe(RUG.r, 170), mat(0xe8d9bd, '', { side: THREE.DoubleSide, roughness: 1 }), RUG.x, DECK.h + 0.008, RUG.z);
  return rug;
}

// ---------- ซุ้มเลื้อยกับจอหนัง ----------
function buildPergola(k, plants) {
  const { box, cyl, tube, mat, glow } = k, wood = mat(OAK, 'wood'), iron = mat(IRON, 'metal'), { x: px, front, back, top } = PERGOLA;
  for (const x of [-px, px]) for (const z of [front, back]) { box(0.2, top, 0.2, wood, x, top / 2, z); box(0.26, 0.2, 0.26, iron, x, 0.1, z); }
  for (const z of [front, back]) { box(px * 2 + 1, 0.2, 0.15, wood, 0, top + 0.06, z); for (const s of [-1, 1]) box(0.09, 0.75, 0.09, wood, s * (px - 0.28), top - 0.28, z, { rz: s * -0.78 }); }
  for (let i = 0; i < 14; i += 1) box(0.08, 0.15, front - back + 0.8, wood, -px + i * px * 2 / 13, top + 0.22, (front + back) / 2);
  buildScreen(k, iron, glow, tube, cyl);
  const mid = (front + back) / 2;
  for (let i = 0; i < 9; i += 1) {
    const x = -px + i * px / 4;
    plants.bush(x, top + 0.38, mid + 0.25 * Math.sin(i * 1.7), 1.15, ['green', 'lime', 'olive'][i % 3], 1, i % 2 ? 0 : Math.PI);
    plants.flowerCloud('paper', x, top + 0.42, front - 0.1, 0.42, 22, [0xd8478a, 0xe86fa6, 0xf3a6c6], 1.1, 0.75);
  }
  // เถาห้อยลงข้างเสา ไม่ล้ำหน้าจอ
  for (const [x, y, s] of [[-px, 2.95, 1.25], [px, 2.9, 1.35], [-px - 0.32, 3.2, 0.95], [px + 0.34, 3.15, 1]]) {
    plants.plant('vine', x, y + 0.45, front + 0.06, s, 'green', Math.round(x * 3 + 40));
    plants.plant('vine', x, y + 0.4, front - 0.14, s * 0.8, 'olive', Math.round(x * 5 + 70));
    plants.flowerCloud('paper', x, y - 0.1, front, 0.26 * s, 14, [0xd8478a, 0xf3a6c6], 1, 2.4);
  }
}

// จอ 4.44 × 2.5 ม. ที่ y 0.45–2.95 คือ MV ใน lounge.js ห้ามขยับ ของทุกชิ้นจึงอยู่นอกช่องนี้หรือหลังระนาบจอ
function buildScreen(k, iron, glow, tube, cyl) {
  const { box, mat } = k, shell = mat(0x1d1f22, 'metal'), lip = mat(0x0e0f11, '', { roughness: 0.25 }), z = -6.33;
  box(4.7, 2.76, 0.12, shell, 0, 1.7, z);
  for (const s of [-1, 1]) {
    box(0.075, 2.76, 0.2, shell, s * 2.3, 1.7, z + 0.05, { round: 0.02 });
    box(0.02, 2.56, 0.05, lip, s * 2.245, 1.7, z + 0.13, { round: 0.004 });
    box(4.68, 0.075, 0.2, shell, 0, 1.7 + s * 1.345, z + 0.05, { round: 0.02 });
    box(4.5, 0.02, 0.05, lip, 0, 1.7 + s * 1.29, z + 0.13, { round: 0.004 });
    for (const y of [-1, 1]) box(0.16, 0.16, 0.215, iron, s * 2.3, 1.7 + y * 1.345, z + 0.05, { round: 0.02 });
    tube([[s * 1.6, 0.4, z - 0.05], [s * 1.6, 0.06, z - 0.05], [s * 1.6, 0.03, z + 0.5]], 0.032, iron, 8);
  }
  // แถบไฟหลังจอส่องกลับขึ้นซุ้ม กับลำโพงแท่งใต้จอ
  box(4.2, 0.03, 0.03, glow(0xff9d5c, 0.1, 2.6, 0xf4d3b0), 0, 3.12, z - 0.08, { round: 0.008 });
  box(2.5, 0.13, 0.16, mat(0x2a2c30, 'cloth'), 0, 0.26, z + 0.12, { round: 0.06 });
  for (const s of [-1, 1]) box(0.05, 0.135, 0.165, mat(0xb98d5a, '', { metalness: 0.7, roughness: 0.3 }), s * 1.24, 0.26, z + 0.12, { round: 0.02 });
  box(0.05, 0.012, 0.005, glow(0x9dffb0, 1.4, 1.8), 1.1, 0.26, z + 0.204, { round: 0.002 });
  // หลังจอ: ครีบระบายความร้อน กล่องไฟ และสายเก็บเป็นมัด มองเห็นได้เมื่อหมุนกล้องรอบตัว
  for (let i = 0; i < 17; i += 1) box(0.05, 2.2, 0.06, shell, -2 + i * 0.25, 1.7, z - 0.09, { round: 0.008 });
  box(0.8, 0.5, 0.14, mat(0x6f7476, 'metal'), 0, 1.2, z - 0.17);
  for (const s of [-0.12, 0, 0.14]) tube([[s, 0.98, z - 0.2], [s * 1.8, 0.5, z - 0.3], [s + 0.6, 0.04, z - 0.35], [2.7, 0.03, z - 0.2]], 0.014, mat(0x17181a), 18);
  cyl(0.03, 0.03, 4.4, iron, 0, 0.42, z - 0.1, 8, 0);
}

let grille;
// ลำโพงแยกจากก้อนรวม เพราะ lounge.js ขยายดอกกับตู้ตามจังหวะเพลง
function buildSpeaker(root, env, { x, z, ry }) {
  const g = new THREE.Group(), k = createRoofKit(g, env), { box, cyl, add, mat } = k;
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  const walnut = mat(0x8f5a38, 'wood'), black = mat(0x1b1c1e, '', { roughness: 0.55 }), brass = mat(0xc9a064, '', { metalness: 0.8, roughness: 0.28 }), rubber = mat(0x0f1011, '', { roughness: 0.42 });
  for (const s of [-1, 1]) { box(0.07, 1.42, 0.62, walnut, s * 0.355, 0.76, 0); box(0.78, 0.07, 0.62, walnut, 0, 0.76 + s * 0.675, 0); }
  box(0.66, 1.3, 0.5, black, 0, 0.76, 0.01, { round: 0.01 });
  for (const a of [-1, 1]) for (const b of [-1, 1]) { cyl(0.035, 0.05, 0.06, brass, a * 0.3, 0.025, b * 0.22, 16); }
  // แหวนโลหะ น็อต ช่องลมเบส และป้ายชื่อ อยู่กับตู้ ไม่ขยับตามดอก
  for (const [y, r] of [[0.5, 0.275], [1.09, 0.135]]) {
    add(new THREE.TorusGeometry(r, 0.016, 10, 48), brass, 0, y, 0.268);
    for (let i = 0; i < 8; i += 1) cyl(0.011, 0.011, 0.02, black, Math.cos(i * 0.785 + 0.39) * r, y + Math.sin(i * 0.785 + 0.39) * r, 0.283, 8, Math.PI / 2);
  }
  add(new THREE.TorusGeometry(0.05, 0.014, 8, 24), black, 0.22, 1.29, 0.265);
  cyl(0.045, 0.045, 0.02, mat(0x030303), 0.22, 1.29, 0.262, 20, Math.PI / 2);
  box(0.16, 0.035, 0.012, brass, -0.18, 1.31, 0.268, { round: 0.004 });
  box(0.016, 0.016, 0.012, k.glow(0xff6a3c, 1.4, 2.4), 0.04, 1.31, 0.268, { round: 0.004 });
  grille ??= paint(64, 64, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 64, 64); c.fillStyle = '#000'; for (const [a, b] of [[16, 16], [48, 48], [48, 16], [16, 48]]) { c.beginPath(); c.arc(a, b, 11, 0, 7); c.fill(); } });
  k.finish();
  const cone = new THREE.Group(), ck = createRoofKit(cone, env);
  cone.position.set(0, 0.5, 0.262);
  for (const [y, r] of [[0, 0.25], [0.59, 0.115]]) {
    // กรวยกระดาษเว้าลึก มีขอบยางพับและครอบกันฝุ่น
    const paper = [[0.2, -0.05], [0.42, -0.034], [0.66, -0.012], [0.84, 0.012]].map(([a, b]) => new THREE.Vector2(a * r, b));
    ck.add(new THREE.LatheGeometry(paper, 40).rotateX(Math.PI / 2), ck.mat(r > 0.2 ? 0x34302c : 0x4a3a2c, 'clay', { side: THREE.DoubleSide }), 0, y, 0);
    ck.add(new THREE.TorusGeometry(r * 0.9, r * 0.085, 10, 44), rubber, 0, y, 0.008);
    ck.add(new THREE.SphereGeometry(r * 0.3, 24, 12).scale(1, 1, 0.45), ck.mat(r > 0.2 ? 0x1a1a1c : 0xc9a064, '', { roughness: 0.3, metalness: r > 0.2 ? 0.1 : 0.7 }), 0, y, -0.03);
    if (r > 0.2) for (const q of [0.45, 0.6, 0.74]) ck.add(new THREE.TorusGeometry(r * q, 0.0028, 5, 40), ck.mat(0x1f1c1a), 0, y, -0.031 + (q - 0.45) * 0.09);
  }
  ck.finish();
  const mesh = new THREE.Mesh(new THREE.RingGeometry(0.12, 0.235, 40), new THREE.MeshStandardMaterial({ color: 0x202226, alphaMap: grille, transparent: true, opacity: 0.55, roughness: 0.4, metalness: 0.6 }));
  mesh.position.set(0, 0.5, 0.29);
  mesh.geometry.attributes.uv.array.forEach((v, i, a) => { a[i] = v * 12; });
  g.add(cone, mesh);
  root.add(g);
  return { cone, box: g };
}

// ---------- ที่นั่งและของกลางชาน ----------
function buildSofa(k, landscape, { x, z, ry, tone }) {
  const { box, tube, mat } = k, wood = mat(OAK, 'wood'), hue = tone ? 0xcfd3c2 : 0xf3e3c6, cloth = mat(hue, 'cloth'), seam = mat(tone ? 0x98a69d : 0xc4b69d, 'cloth');
  k.at(x, DECK.h, z, ry, () => {
    for (let i = 0; i < 5; i += 1) box(2.6, 0.06, 0.2, wood, 0, 0.18, -0.44 + i * 0.23, { round: 0.012 });
    for (const u of [-1, 0, 1]) box(0.14, 0.15, 1.1, wood, u, 0.075, 0, { round: 0.012 });
    for (const s of [-0.64, 0.64]) {
      box(1.24, 0.21, 1.08, cloth, s, 0.3, 0.02, { round: 0.08 });
      box(1.22, 0.56, 0.24, cloth, s, 0.62, -0.46, { rx: -0.14, round: 0.09 });
      // กุ๊นขอบเบาะกับกระดุม
      for (const y of [0.225, 0.375]) tube([[s - 0.57, y, 0.52], [s, y, 0.565], [s + 0.57, y, 0.52]], 0.009, seam, 10);
      for (const q of [-0.3, 0.3]) k.add(new THREE.SphereGeometry(0.022, 10, 8), seam, s + q, 0.64, -0.335);
    }
    box(0.5, 0.5, 0.17, printed(landscape, 'bloom', ['#e0b368', '#f6ead2', '#b8553c']), -0.98, 0.62, -0.24, { rx: -0.25, ry: 0.2, round: 0.07 });
    box(0.48, 0.48, 0.17, printed(landscape, 'stripe', ['#b8553c', '#e8d5b3', '#3f6076']), 1, 0.61, -0.24, { rx: -0.25, ry: -0.25, round: 0.07 });
    // ผ้าคลุมพาดพนัก ชายห้อยลงมาถึงเบาะ
    const throwCloth = printed(landscape, tone ? 'check' : 'stripe', tone ? ['#efe6d6', '#7a9a5c'] : ['#efe3d2', '#8aa39f', '#c0604c']);
    box(0.62, 0.035, 0.34, throwCloth, tone ? -0.45 : 0.45, 0.905, -0.5, { rx: -0.14, round: 0.015 });
    box(0.62, 0.5, 0.03, throwCloth, tone ? -0.45 : 0.45, 0.67, -0.312, { rx: -0.14, round: 0.013 });
    box(0.62, 0.62, 0.03, throwCloth, tone ? -0.45 : 0.45, 0.6, -0.64, { rx: -0.1, round: 0.013 });
  });
}

const SLEEVES = [0xb0341d, 0x3f6076, 0xe0b368, 0x5e7468, 0xd8c7a8, 0x7a4a6a, 0x2f6d6a, 0xe8eae4];
function buildCrate(k) {
  const { box, mat } = k, wood = mat(0xc99a68, 'wood');
  k.at(CRATE.x, DECK.h, CRATE.z, CRATE.ry, () => {
    for (let i = 0; i < 3; i += 1) for (const s of [-1, 1]) { box(0.62, 0.09, 0.02, wood, 0, 0.08 + i * 0.115, s * 0.19, { round: 0.006 }); box(0.02, 0.09, 0.36, wood, s * 0.3, 0.08 + i * 0.115, 0, { round: 0.006 }); }
    box(0.58, 0.02, 0.36, wood, 0, 0.03, 0);
    for (let i = 0; i < 17; i += 1) box(0.012, 0.33, 0.33, mat(SLEEVES[i % 8], '', { roughness: 0.6 }), -0.25 + i * 0.03, 0.21 + (i % 3) * 0.008, 0, { rz: -0.07, round: 0.003 });
  });
}

function buildRecordTable(k, root, env) {
  const { cyl, add, mat } = k, { x, z, r } = RECORD, y = DECK.h;
  cyl(r + 0.1, r + 0.15, 0.16, mat(0xa8744a, 'wood'), x, y + 0.08, z, 64);
  const disc = new THREE.Group();
  disc.position.set(x, y + 0.18, z);
  const dk = createRoofKit(disc, env);
  const put = (geo, color, h, rough) => dk.add(geo, dk.mat(color, '', { roughness: rough }), 0, h, 0);
  put(new THREE.CylinderGeometry(r, r, 0.04, 96), 0x141215, 0, 0.24);
  for (let i = 0; i < 26; i += 1) put(new THREE.RingGeometry(r * (0.38 + i * 0.023), r * (0.384 + i * 0.023 + (i % 7 ? 0 : 0.006)), 96).rotateX(-Math.PI / 2), i % 7 ? 0x39343a : 0x07060a, 0.022, 0.18);
  put(new THREE.CylinderGeometry(r * 0.34, r * 0.34, 0.02, 48), 0xb0341d, 0.018, 0.8);
  put(new THREE.CylinderGeometry(r * 0.04, r * 0.04, 0.03, 16), 0xf0e4d2, 0.024, 0.8);
  // จุดบนป้ายทำให้เห็นว่าแผ่นกำลังหมุน
  const mark = new THREE.Mesh(new THREE.CircleGeometry(r * 0.05, 20).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xf0e4d2 }));
  mark.position.set(r * 0.22, 0.03, 0);
  disc.add(mark);
  dk.finish();
  root.add(disc);
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.12, 12), mat(0xc9a064, '', { metalness: 0.75, roughness: 0.3 }), x + r + 0.02, y + 0.21, z - 0.5);
  k.tube([[x + r + 0.02, y + 0.27, z - 0.5], [x + r * 0.9, y + 0.28, z - 0.1], [x + r * 0.62, y + 0.23, z + 0.2]], 0.018, mat(0xc9a064, '', { metalness: 0.75, roughness: 0.3 }), 14);
  return disc;
}

function buildSeating(k, root, env, plants) {
  const { box, cyl, add, tube, mat, glow } = k, wood = mat(OAK, 'wood'), iron = mat(IRON, 'metal');
  for (const s of SOFAS) buildSofa(k, env.landscape, s);
  const bag = beanbagGeometry();
  for (const b of BEANBAGS) k.at(b.x, DECK.h, b.z, b.ry, () => {
    const hue = b.tone ? 0x5e7468 : 0xb8694a;
    add(bag, mat(hue, 'cloth'));
    add(new THREE.TorusGeometry(0.075, 0.013, 8, 18, Math.PI), mat(hue, 'cloth'), 0, 0.62, -0.42, -0.4); // หูหิ้ว
  });
  buildCrate(k);
  const y = DECK.h;
  cyl(TABLE.r, TABLE.r, 0.05, mat(0xa8744a, 'wood'), TABLE.x, y + 0.42, TABLE.z, 48);
  add(new THREE.TorusGeometry(TABLE.r, 0.014, 8, 56).rotateX(Math.PI / 2), iron, TABLE.x, y + 0.42, TABLE.z);
  for (let i = 0; i < 3; i += 1) { const a = i * 2.094; tube([[TABLE.x + Math.cos(a) * 0.08, y + 0.4, TABLE.z + Math.sin(a) * 0.08], [TABLE.x + Math.cos(a) * 0.12, y + 0.18, TABLE.z + Math.sin(a) * 0.12], [TABLE.x + Math.cos(a) * 0.34, y + 0.01, TABLE.z + Math.sin(a) * 0.34]], 0.018, iron, 12); }
  for (const [a, color] of [[0.4, 0xf0e4d2], [3.4, 0xb85a3e]]) {
    const cx = TABLE.x + Math.cos(a) * 0.28, cz = TABLE.z + Math.sin(a) * 0.28, china = mat(color, '', { roughness: 0.25, side: THREE.DoubleSide });
    cyl(0.085, 0.07, 0.012, china, cx, y + 0.452, cz, 28);
    add(new THREE.LatheGeometry([[0.03, 0], [0.045, 0.01], [0.055, 0.06], [0.058, 0.1], [0.052, 0.1], [0.045, 0.03]].map((p) => new THREE.Vector2(...p)), 28), china, cx, y + 0.458, cz);
    add(new THREE.TorusGeometry(0.026, 0.007, 8, 16), china, cx + 0.07, y + 0.51, cz);
    cyl(0.05, 0.05, 0.004, mat(0x4a2c1c, '', { roughness: 0.15 }), cx, y + 0.545, cz, 24);
  }
  // แจกันดอกไม้กับเทียนกลางโต๊ะ
  add(new THREE.LatheGeometry([[0.03, 0], [0.05, 0.03], [0.045, 0.09], [0.022, 0.13], [0.03, 0.15]].map((p) => new THREE.Vector2(...p)), 24), mat(0x7fa3a0, '', { roughness: 0.2, side: THREE.DoubleSide }), TABLE.x, y + 0.445, TABLE.z - 0.18);
  for (let i = 0; i < 7; i += 1) { const a = i * 2.4, r = 0.02 + (i % 3) * 0.022; plants.flower(['rose', 'daisy'][i % 2], TABLE.x + Math.cos(a) * r, y + 0.68 + (i % 3) * 0.03, TABLE.z - 0.18 + Math.sin(a) * r, [0xf2b8bf, 0xffffff, 0xe58c96][i % 3], 0.72, new THREE.Vector3(Math.cos(a) * 0.5, 1, Math.sin(a) * 0.5), 0.12); }
  cyl(0.04, 0.04, 0.05, mat(0xe9ded0, '', { roughness: 0.4 }), TABLE.x - 0.05, y + 0.47, TABLE.z + 0.2, 20);
  add(new THREE.SphereGeometry(0.014, 10, 8).scale(1, 2, 1), glow(0xffb04a, 1.2, 4), TABLE.x - 0.05, y + 0.522, TABLE.z + 0.2);
  k.at(BENCH.x, 0, BENCH.z, BENCH.ry, () => {
    for (let i = 0; i < 3; i += 1) box(1.9, 0.06, 0.16, wood, 0, 0.39, -0.17 + i * 0.18);
    for (let i = 0; i < 2; i += 1) box(1.9, 0.16, 0.05, wood, 0, 0.62 + i * 0.21, -0.32 - i * 0.05, { rx: -0.15 });
    for (const s of [-0.8, 0.8]) {
      tube([[s, 0.02, 0.24], [s, 0.3, 0.2], [s, 0.35, -0.05], [s, 0.3, -0.24], [s, 0.02, -0.32]], 0.024, iron, 18);
      box(0.05, 0.6, 0.05, iron, s, 0.64, -0.36, { rx: -0.15 });
      tube([[s, 0.4, 0.24], [s, 0.62, 0.22], [s, 0.64, 0], [s, 0.6, -0.34]], 0.02, iron, 14);
    }
  });
  return buildRecordTable(k, root, env);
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

export function buildRoof(scene, env) {
  const { landscape } = env, root = new THREE.Group(), k = createRoofKit(root, env), plants = createPlants(root, landscape, k.sway);
  root.name = 'Roof';
  const floor = buildRoofFloor(k, root, landscape);
  floor.push(buildRug(k, root));
  buildPergola(k, plants);
  const speakers = SPEAKERS.map((s) => buildSpeaker(root, env, s));
  const record = buildSeating(k, root, env, plants);
  buildHouse(k);
  buildLaundry(k, root, landscape);
  buildGarden(k, plants);
  buildScope(k);
  buildLights(k);
  const city = buildCity(root, env), rail = buildRail(city.root, env);
  k.finish();
  plants.finish();
  const cat = buildCat();
  cat.root.position.set(CAT.x, DECK.h, CAT.z);
  cat.root.rotation.y = CAT.ry;
  root.add(cat.root);
  const contacts = createContacts(root), ground = (x, z, w, d = w, round = true) => contacts.still(x, 0.01, z, w, d, round);
  for (const s of SOFAS) contacts.still(s.x, DECK.h + 0.02, s.z, 2, 3.4, true);
  for (const b of [...BEANBAGS, CAT, TABLE]) contacts.still(b.x, DECK.h + 0.02, b.z, 1.5, 1.5, true);
  for (const [x, z, r] of POTS) ground(x, z, r * 3.4);
  for (const s of SPEAKERS) ground(s.x, s.z, 1.3);
  for (const b of BEDS) ground(b.x, b.z, b.w + 0.7, b.d + 0.7, false);
  for (const c of COOLERS) ground(c.x, c.z, 1.1, 1.8, false);
  ground(TREE.x, TREE.z, TREE.w + 0.7, TREE.w + 0.7, false);
  const seatHits = addSeatHits(root);
  scene.add(root);
  for (const o of [record, ...speakers.flatMap(({ cone, box }) => [cone, box])]) o.userData.live = true; // หมุนหรือขยายตามเพลง
  mergeStatic(root, { lists: [floor], onMaterial: landscape.shine });
  sleepWhenHidden(root);
  let time = 0;
  return {
    root, floor, seatHits, speakers,
    quality(q) {
      k.quality(q);
      plants.quality(q.decor);
      city.quality(q);
    },
    update(dt, { night, music, calm }) {
      time = (time + dt * (calm ? 0.45 : 1)) % 3600;
      k.light(night, time);
      city.update(time, night);
      rail(time, night);
      if (music) record.rotation.y -= dt * (calm ? 0.6 : 1.8);
      cat.update(dt);
    },
  };
}
