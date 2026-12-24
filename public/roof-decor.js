// ของรอบดาดฟ้า: บ้านบันได ถังน้ำ สวนกระถาง แอร์ ท่อ กล้องดูดาว และไฟราว
import * as THREE from 'three';
import { rng } from './lounge-terrain.js';
import { paint } from './roof-kit.js';
import { hangLaundry } from './roof-fabric.js';
import { BEDS, COOLERS, HOUSE, LINE, PERGOLA, POLES, POTS, ROOF, SCOPE, TREE } from './roof-land.js';

const IRON = 0x35302d;

// ใบปิดหนังกับคอนเสิร์ตที่แปะซ้อนกันบนผนัง
function posters() {
  return paint(512, 512, (g) => {
    const sheets = [[0, '#c9543c', '#f3e2c3'], [256, '#27506b', '#f0b85c']];
    for (const [x, base, ink] of sheets) {
      g.fillStyle = base; g.fillRect(x, 0, 256, 512);
      g.fillStyle = ink; g.beginPath(); g.arc(x + 128, 190, 86, 0, 7); g.fill();
      g.fillStyle = base; for (let r = 78; r > 26; r -= 12) { g.strokeStyle = base; g.lineWidth = 3; g.beginPath(); g.arc(x + 128, 190, r, 0, 7); g.stroke(); }
      g.beginPath(); g.arc(x + 128, 190, 16, 0, 7); g.fill();
      g.fillStyle = ink; g.textAlign = 'center'; g.font = '700 44px "Kanit", sans-serif'; g.fillText(x ? 'คืนดูดาว' : 'ฟังด้วยกัน', x + 128, 360);
      g.font = '500 24px "Kanit", sans-serif'; g.fillText(x ? 'บนดาดฟ้า' : 'แผ่นเสียงทั้งคืน', x + 128, 402); g.fillRect(x + 36, 440, 184, 5);
    }
    const r = rng(3); for (let i = 0; i < 500; i += 1) { g.fillStyle = `rgba(250,240,220,${r() * 0.12})`; g.fillRect(r() * 512, r() * 512, 1 + r() * 26, 1); }
  });
}

export function buildHouse(k) {
  const { box, cyl, tube, add, mat, glow } = k, wall = mat(0xe8dccb, 'plaster'), trim = mat(0xf0e8da), iron = mat(IRON, 'metal'), door = mat(0x2f6d6a, 'wood'), cap = mat(0xb4a899, 'concrete');
  k.at(HOUSE.x, 0, HOUSE.z, 0, () => {
    const { w, d, h } = HOUSE, z = d / 2;
    box(w, h, d, wall, 0, h / 2, 0);
    box(w + 0.02, 0.5, d + 0.02, mat(0x9c6f58, 'brick'), 0, 0.25, 0, { round: 0.01 }); // เชิงผนังอิฐ
    box(w + 0.4, 0.17, d + 0.4, cap, 0, h + 0.07, 0);
    // ประตูบานไม้มีลูกฟัก กล่องจดหมาย และธรณีปูน
    box(1.3, 2.4, 0.1, trim, 0.75, 1.2, z);
    box(1.12, 2.26, 0.08, door, 0.75, 1.13, z + 0.04);
    for (const s of [-0.27, 0.27]) for (const [y, ph] of [[0.55, 0.7], [1.35, 0.62]]) box(0.4, ph, 0.03, door, 0.75 + s, y, z + 0.085, { round: 0.012 });
    box(0.92, 0.36, 0.03, glow(0xffc27a, 0.05, 1.5, 0x9fb3b6), 0.75, 1.96, z + 0.085, { round: 0.02 });
    for (const s of [-0.15, 0.15]) box(0.03, 0.36, 0.04, door, 0.75 + s, 1.96, z + 0.095, { round: 0.005 });
    box(1.5, 0.09, 0.5, cap, 0.75, 0.045, z + 0.25);
    const brass = mat(0xd0a55c, '', { metalness: 0.75, roughness: 0.3 });
    add(new THREE.SphereGeometry(0.045, 14, 10), brass, 0.32, 1.1, z + 0.13);
    box(0.07, 0.2, 0.02, brass, 0.32, 1.1, z + 0.09, { round: 0.008 });
    // หน้าต่างบานเกล็ด
    box(0.98, 0.86, 0.05, glow(0xffc27a, 0.02, 1.3, 0x6f8791), -0.95, 1.8, z + 0.01);
    for (let i = 0; i < 9; i += 1) box(0.94, 0.02, 0.07, mat(0xcfd8d8, '', { roughness: 0.15 }), -0.95, 1.44 + i * 0.09, z + 0.045, { rx: 0.7, round: 0.004 });
    for (const s of [-1, 1]) { box(0.07, 1, 0.12, trim, -0.95 + s * 0.52, 1.8, z + 0.03); box(1.12, 0.07, 0.14, trim, -0.95, 1.8 + s * 0.46, z + 0.03); }
    // กันสาดสังกะสีลอน
    const tin = mat(0xb8553c, 'metal');
    k.at(0.75, 2.7, z + 0.36, 0, () => { for (let i = 0; i < 23; i += 1) add(new THREE.CylinderGeometry(0.045, 0.045, 0.92, 8, 1, false, 0, Math.PI), tin, -0.88 + i * 0.08, 0, 0, Math.PI / 2 + 0.25, 0, 0); });
    for (const s of [-0.75, 0.75]) tube([[0.75 + s, 2.38, z + 0.03], [0.75 + s, 2.42, z + 0.4], [0.75 + s, 2.56, z + 0.72]], 0.016, iron, 8);
    // โคมผนัง มิเตอร์ ท่อน้ำ และสายไฟ
    tube([[-0.05, 2.35, z], [-0.05, 2.45, z + 0.16], [-0.05, 2.32, z + 0.24]], 0.015, iron, 8);
    add(new THREE.ConeGeometry(0.13, 0.12, 20, 1, true), mat(0x2f4a49, '', { side: THREE.DoubleSide }), -0.05, 2.29, z + 0.24);
    add(new THREE.SphereGeometry(0.05, 12, 8), glow(0xffc070, 0.2, 3, 0xffe9c8), -0.05, 2.25, z + 0.24);
    const side = w / 2;
    for (const [pz, r] of [[1.55, 0.05], [1.38, 0.03]]) { cyl(r, r, h, mat(0xb7a58f, 'metal'), side + 0.07, h / 2, pz, 12); for (const y of [0.5, 1.6, 2.7]) box(0.03, 0.05, r * 2 + 0.05, iron, side + 0.05, y, pz, { round: 0.005 }); }
    box(0.18, 0.5, 0.36, mat(0x8d9694, 'metal'), side + 0.08, 1.5, 0.95);
    add(new THREE.CylinderGeometry(0.09, 0.09, 0.05, 20), mat(0xdfe7e8, '', { roughness: 0.1 }), side + 0.18, 1.58, 0.95, 0, 0, Math.PI / 2);
    tube([[side + 0.06, 1.25, 0.95], [side + 0.06, 0.8, 1], [side + 0.06, 0.12, 1.2]], 0.014, iron, 10);
    const print = new THREE.MeshStandardMaterial({ map: posters(), roughness: 0.95 });
    add(new THREE.PlaneGeometry(1.5, 1.1), print, side + 0.012, 1.5, -0.55, 0, Math.PI / 2, -0.015);
    // ถังน้ำไม้: แผ่นไม้ตั้งเรียงรอบ ห่วงเหล็กมีน็อต ขาถัก และบันไดลิง
    const stave = mat(0xb98a5e, 'wood'), tx = -0.2, tz = -0.2, R = 1.15;
    for (let i = 0; i < 26; i += 1) { const a = i / 26 * Math.PI * 2; box(0.27, 1.8, 0.07, stave, tx + Math.sin(a) * R, h + 1.5, tz + Math.cos(a) * R, { ry: a, round: 0.012 }); }
    add(new THREE.ConeGeometry(1.36, 0.6, 28, 3), mat(0x6b5a50, 'metal'), tx, h + 2.72, tz);
    add(new THREE.SphereGeometry(0.09, 12, 8), iron, tx, h + 3.05, tz);
    for (const y of [0.78, 1.25, 1.75, 2.22]) { add(new THREE.TorusGeometry(R + 0.045, 0.022, 6, 48).rotateX(Math.PI / 2), iron, tx, h + y, tz); box(0.1, 0.09, 0.06, iron, tx, h + y, tz + R + 0.06, { round: 0.01 }); }
    for (const a of [-1, 1]) for (const b of [-1, 1]) { box(0.13, 0.62, 0.13, iron, tx + a * 0.75, h + 0.36, tz + b * 0.75); }
    for (const s of [-1, 1]) for (const r of [-0.36, 0.36]) box(1.62, 0.05, 0.05, iron, tx, h + 0.36, tz + s * 0.75, { rz: r });
    for (const s of [-0.17, 0.17]) cyl(0.018, 0.018, 2.6, iron, tx + 0.55 + s, h + 1.35, tz + 1.24, 6);
    for (let i = 0; i < 9; i += 1) box(0.34, 0.025, 0.025, iron, tx + 0.55, h + 0.25 + i * 0.29, tz + 1.24, { round: 0.005 });
    tube([[tx - 0.5, h + 0.62, tz + 1], [tx - 0.7, h + 0.4, tz + 1.7], [tx - 1.5, h + 0.2, tz + 2.1], [tx - 1.6, h - 0.5, tz + 2.2]], 0.045, mat(0x8f7a62, 'metal'), 18);
  });
}

export function buildLaundry(k, root, landscape) {
  const { box, cyl, tube, mat } = k, iron = mat(IRON, 'metal'), { half } = LINE, top = 2.72;
  k.at(LINE.x, 0, LINE.z, LINE.ry, () => {
    for (const x of [-half, half]) {
      cyl(0.045, 0.06, 2.8, iron, x, 1.4, 0, 12);
      cyl(0.2, 0.26, 0.16, mat(0x9d9488, 'concrete'), x, 0.08, 0, 20);
      box(0.06, 0.06, 0.85, iron, x, top, 0);
      for (const s of [-1, 1]) box(0.03, 0.03, 0.42, iron, x, top - 0.16, s * 0.18, { rx: s * -0.85, round: 0.005 });
    }
    for (const z of [-0.34, 0.34]) tube([[-half, top + 0.02, z], [0, top - 0.08, z], [half, top + 0.02, z]], 0.009, mat(0xd8d2c4), 12);
    // ตะกร้าหวายใต้ราว
    const cane = mat(0xc79a62, 'wood');
    for (let i = 0; i < 6; i += 1) k.add(new THREE.TorusGeometry(0.22 + i * 0.011, 0.018, 6, 26).rotateX(Math.PI / 2), cane, 0.35, 0.03 + i * 0.045, 0);
  });
  hangLaundry(root, landscape, k, LINE);
}

const POT_PLANTS = [
  ['palm', 'green'], ['broad', 'deep'], ['bush', 'olive', 'rose', [0xf6d9d5, 0xe58c96, 0xc9475a]], ['blade', 'green'], ['bush', 'green', 'daisy', [0xffffff, 0xfff3d6]],
  ['palm', 'lime'], ['broad', 'green'], ['bush', 'lime', 'spike', [0x8f7bd0, 0xa793dd]], ['bush', 'deep', 'paper', [0xd8478a, 0xe86fa6, 0xc93374]],
];
export function buildGarden(k, plants) {
  const { box, cyl, tube, add, mat } = k, wood = mat(0xd9b58c, 'wood'), soil = mat(0x5a4636, 'soil'), iron = mat(IRON, 'metal'), rand = rng(5);
  // แปลงไม้: แผ่นไม้ซ้อนสามชั้นมีเสามุม ปลูกหลายชนิดคละความสูง
  BEDS.forEach(({ x, z, w, d }, i) => {
    for (let n = 0; n < 3; n += 1) for (const s of [-1, 1]) { box(w, 0.17, 0.05, wood, x, 0.1 + n * 0.185, z + s * (d / 2 - 0.025), { round: 0.012 }); box(0.05, 0.17, d - 0.1, wood, x + s * (w / 2 - 0.025), 0.1 + n * 0.185, z, { round: 0.012 }); }
    for (const a of [-1, 1]) for (const b of [-1, 1]) box(0.09, 0.6, 0.09, wood, x + a * (w / 2 - 0.07), 0.3, z + b * (d / 2 - 0.07));
    box(w - 0.12, 0.44, d - 0.12, soil, x, 0.28, z, { round: 0.02 });
    const back = i ? 0.18 : -0.18, n = Math.round(w * 2);
    for (let q = 0; q < n; q += 1) {
      const px = x - w / 2 + 0.28 + q * (w - 0.56) / (n - 1), tall = 0.42 + rand() * 0.2;
      plants.bush(px, 0.44, z + back, tall * 1.1, ['green', 'olive', 'lime'][q % 3], 0, rand() * 6);
      plants.flowerCloud(['rose', 'daisy', 'paper'][(q + i) % 3], px, 0.44 + tall * 0.5, z + back, tall * 0.62, 11, [[0xf2b8bf, 0xe0637a], [0xffffff, 0xffe9a8], [0xf0a24a, 0xf6c871]][(q + i) % 3]);
      for (let s = 0; s < 7; s += 1) plants.flower('spike', px + (rand() - 0.5) * 0.4, 0.82 + rand() * 0.24, z - back * 1.3 + (rand() - 0.5) * 0.2, [0x8f7bd0, 0x7767c4, 0xb7a4e6][s % 3], 1.05, null, 0.4);
      for (let s = 0; s < 3; s += 1) plants.flower('daisy', px + (rand() - 0.5) * 0.5, 0.72 + rand() * 0.16, z - back * 1.8 + (rand() - 0.5) * 0.12, [0xffffff, 0xffd9e4, 0xfff0b8][s], 1.1, null, 0.24);
    }
  });
  POTS.forEach(([x, z, r, hue], i) => {
    const clay = mat(hue, 'clay'), rim = r * 1.45, [kind, tone, bloom, hues] = POT_PLANTS[i];
    // กระถางกลึง: ท้องป่อง ขอบปากหนา มีร่องลาย
    const outline = [[0.62, 0], [0.74, 0.06], [0.9, 0.6], [0.97, 1.1], [0.95, 1.26], [1.08, 1.3], [1.1, 1.52], [0.98, 1.55], [0.92, 1.42]].map(([a, b]) => new THREE.Vector2(a * r, b * r));
    add(new THREE.LatheGeometry(outline, 36), clay, x, 0.03, z);
    for (const y of [0.55, 0.7]) add(new THREE.TorusGeometry(r * (0.86 + y * 0.06), r * 0.02, 5, 36).rotateX(Math.PI / 2), clay, x, y * r + 0.03, z);
    cyl(r * 0.95, r * 0.85, 0.04, mat(hue, 'clay'), x, 0.02, z, 28); // จานรอง
    cyl(r * 0.93, r * 0.93, 0.03, soil, x, rim, z, 24);
    if (kind === 'bush') {
      plants.bush(x, rim - 0.02, z, r * 2.3, tone, 0, i);
      plants.flowerCloud(bloom, x, rim + r * 1.05, z, r * 1.3, 38, hues, 1.1);
    } else plants.plant(kind, x, rim, z, { palm: 1.25, broad: 1.15, blade: 1.15 }[kind] * (0.7 + r), tone, i + 2);
  });
  // ต้นไม้ในกระบะ
  for (let n = 0; n < 4; n += 1) for (const s of [-1, 1]) { box(TREE.w, 0.165, 0.06, wood, TREE.x, 0.1 + n * 0.175, TREE.z + s * (TREE.w / 2 - 0.03), { round: 0.012 }); box(0.06, 0.165, TREE.w - 0.1, wood, TREE.x + s * (TREE.w / 2 - 0.03), 0.1 + n * 0.175, TREE.z, { round: 0.012 }); }
  box(TREE.w - 0.14, 0.6, TREE.w - 0.14, soil, TREE.x, 0.34, TREE.z);
  k.at(TREE.x, 0.62, TREE.z, 0.6, () => {
    const bark = mat(0x9a7a60, 'wood'), h = 2;
    tube([[0, 0, 0], [0.09, h * 0.35, 0.03], [-0.06, h * 0.7, 0], [0.02, h, 0]], 0.095, bark);
    for (const [a, from] of [[0.6, 0.55], [2.9, 0.65], [4.6, 0.5], [1.8, 0.78]]) tube([[0, h * from, 0], [Math.cos(a) * 0.35, h * (from + 0.13), Math.sin(a) * 0.35], [Math.cos(a) * 0.62, h * (from + 0.36), Math.sin(a) * 0.62]], 0.036, bark, 8);
  });
  for (const [dx, y, dz, s, tone] of [[0, 2.55, 0, 1.5, 'green'], [0.6, 2.2, 0.35, 1.15, 'lime'], [-0.6, 2.25, -0.2, 1.2, 'green'], [0.1, 2.1, -0.65, 1.1, 'deep'], [-0.2, 2.15, 0.65, 1.1, 'lime']]) plants.bush(TREE.x + dx, y, TREE.z + dz, s, tone, 0, dx * 5);
  for (let i = 0; i < 9; i += 1) plants.flower('daisy', TREE.x + (rand() - 0.5) * 1.1, 0.8, TREE.z + 0.45 + rand() * 0.2, [0xffffff, 0xffe9a8][i % 2], 1, null, 0.16);

  for (const { x, z } of COOLERS) k.at(x, 0, z, Math.PI / 2, () => {
    const shell = mat(0xe6e2da, 'metal'), dark = mat(0x23262a);
    box(1.28, 0.94, 0.54, shell, 0, 0.6, 0, { round: 0.04 });
    cyl(0.36, 0.36, 0.03, dark, -0.15, 0.61, 0.262, 32, Math.PI / 2);
    for (let b = 0; b < 4; b += 1) box(0.31, 0.1, 0.012, mat(0x5d6367), -0.15 + Math.cos(b * 1.571 + 0.4) * 0.17, 0.61 + Math.sin(b * 1.571 + 0.4) * 0.17, 0.283, { rz: b * 1.571 + 0.4, ry: 0.3, round: 0.004 });
    for (let i = 1; i < 7; i += 1) add(new THREE.TorusGeometry(0.058 * i, i === 6 ? 0.018 : 0.005, 6, 34), iron, -0.15, 0.61, 0.3);
    for (let i = 0; i < 4; i += 1) box(0.7, 0.008, 0.008, iron, -0.15, 0.61, 0.302, { rz: i * 0.785, round: 0.002 });
    for (let i = 0; i < 8; i += 1) box(0.26, 0.018, 0.02, dark, 0.44, 0.32 + i * 0.065, 0.268, { round: 0.004 });
    box(1.15, 0.13, 0.38, iron, 0, 0.065, 0);
    tube([[0.62, 0.3, 0.1], [0.78, 0.24, 0.05], [0.8, 0.08, -0.1], [0.8, 0.06, -0.5]], 0.026, mat(0xe8e2d4), 12);
  });
  // ท่อกับรางระบายน้ำริมขอบ และก๊อกน้ำกับสายยาง
  const pipe = mat(0xa69a88, 'metal');
  tube([[ROOF.x0 + 0.35, 0.1, -3.6], [ROOF.x0 + 0.35, 0.1, 2.3], [ROOF.x0 + 0.3, 0.12, 2.6], [ROOF.x0 + 0.18, 0.4, 2.65]], 0.05, pipe, 24);
  const hose = mat(0x4f8f5c, '', { roughness: 0.4 });
  for (let i = 0; i < 5; i += 1) add(new THREE.TorusGeometry(0.2 + (i % 2) * 0.02, 0.018, 6, 28).rotateX(Math.PI / 2), hose, -6.5, 0.03 + i * 0.03, 6.7);
  tube([[-6.3, 0.03, 6.6], [-6, 0.03, 6.2], [-5.4, 0.03, 6.5], [-5, 0.03, 6.3]], 0.018, hose, 16);
  // บัวรดน้ำ
  const can = mat(0x5d8f93, 'metal');
  k.at(8, 0, 1.6, 0.7, () => { cyl(0.14, 0.16, 0.26, can, 0, 0.13, 0, 24); tube([[0.13, 0.08, 0], [0.28, 0.2, 0], [0.4, 0.34, 0]], 0.022, can, 8); cyl(0.05, 0.025, 0.05, can, 0.42, 0.36, 0, 14); tube([[-0.13, 0.08, 0], [-0.26, 0.2, 0], [-0.08, 0.34, 0]], 0.013, can, 10); });
}

export function buildScope(k) {
  const { cyl, tube, add, box, mat } = k, brass = mat(0xc99a52, '', { metalness: 0.8, roughness: 0.28 }), navy = mat(0x24405c, '', { roughness: 0.3, metalness: 0.2 }), wood = mat(0xa8744a, 'wood');
  k.at(SCOPE.x, 0, SCOPE.z, SCOPE.ry, () => {
    for (let i = 0; i < 3; i += 1) { const a = i * 2.094; tube([[Math.cos(a) * 0.36, 0, Math.sin(a) * 0.36], [Math.cos(a) * 0.05, 1.05, Math.sin(a) * 0.05]], 0.022, wood, 2); cyl(0.03, 0.036, 0.05, brass, Math.cos(a) * 0.36, 0.025, Math.sin(a) * 0.36, 10); }
    cyl(0.06, 0.08, 0.14, brass, 0, 1.1, 0, 18);
    const tilt = -0.72, at = (t) => [0, 1.28 + Math.sin(-tilt) * t, Math.cos(tilt) * t];
    const barrel = (r1, r2, len, t, m) => add(new THREE.CylinderGeometry(r1, r2, len, 24), m, ...at(t), Math.PI / 2 + tilt);
    barrel(0.085, 0.085, 0.8, 0.12, navy); barrel(0.1, 0.1, 0.12, 0.56, brass); barrel(0.05, 0.05, 0.2, -0.36, brass); barrel(0.034, 0.028, 0.12, -0.5, navy);
    barrel(0.082, 0.082, 0.01, 0.621, mat(0x7fa6d8, '', { roughness: 0.03, metalness: 0.4 }));
    box(0.05, 0.05, 0.3, brass, 0.11, 1.42, 0.06, { rx: tilt });
  });
}

export function buildLights(k) {
  const { cyl, box, mat, glow, string, lamp, add } = k, iron = mat(IRON, 'metal'), [left, right] = POLES, top = 3.35;
  for (const { x, z } of POLES) {
    cyl(0.05, 0.07, top + 0.05, iron, x, top / 2, z, 12);
    cyl(0.24, 0.3, 0.2, mat(0xb0a596, 'concrete'), x, 0.1, z, 24);
    add(new THREE.SphereGeometry(0.07, 14, 10), iron, x, top + 0.06, z);
  }
  const a = [-PERGOLA.x, PERGOLA.top + 0.1, PERGOLA.front], b = [PERGOLA.x, PERGOLA.top + 0.1, PERGOLA.front], c = [left.x, top, left.z], d = [right.x, top, right.z];
  // ขึงเฉพาะสองข้าง เพราะกล้องมองลงมาแล้วสายด้านหน้าจะพาดจอหนังกับตัวละคร
  string(a, c, 0.4, 17);
  string(b, d, 0.4, 17);
  lamp(-3.4, 2.9, 1.8, 15, 10);
  lamp(3.4, 2.9, 1.8, 15, 10);
  lamp(HOUSE.x + 0.75, 2.5, HOUSE.z + HOUSE.d / 2 + 1, 7, 6);
  // โคมเตี้ยริมทาง
  for (const [x, z] of [[-6.6, -2.6], [6.6, -1.2], [-6.6, 1.6], [6.6, 2.6]]) {
    cyl(0.03, 0.04, 0.42, iron, x, 0.21, z, 10);
    cyl(0.07, 0.07, 0.12, glow(0xffb866, 0.15, 2.6, 0xffe6c0), x, 0.46, z, 16);
    add(new THREE.ConeGeometry(0.13, 0.07, 18), iron, x, 0.56, z);
  }
}
