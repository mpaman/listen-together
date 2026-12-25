// ลานเวที: ซุ้มไม้โค้งซ้อนชั้นรับจอ พื้นเวทียก ลำโพงไม้ พรมผืนใหญ่ แล้ววงนั่งคุยห่าง ๆ หันหาจอ (Man 12-24: เอาแนวชิว ไม่เอาไฟส่อง)
// ตำแหน่งทุกอย่างคำนวณจาก lounge-terrain.js (FAN, RUG, SOFAS, NOOKS, PLATFORM) จุดนั่งกับของที่เห็นจึงตรงกันเสมอ
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { withSurface } from './lounge-surface.js';
import { createContacts } from './lounge-contact.js';
import { BEANBAGS, FAN, fan, NOOKS, PLATFORM, platformEdge, RUG, SOFA_TOP, SOFAS } from './lounge-terrain.js';

const LAYER = { curb: 0.005, pave: 0.011, floor: 0.017, contact: 0.021 }; // ซ้อนห่างกันพอไม่ให้ผิวสู้กัน
const soft = (color) => new THREE.MeshLambertMaterial({ color });
const cloth = (color) => withSurface(soft(color), 'fabric');
const LINEN = 0xd8c8a4, MOSS = 0x66774a, CLAY = 0xa8583c;

function put(parent, geometry, material, x = 0, y = 0, z = 0, { rx = 0, ry = 0, rz = 0, shadow = true } = {}) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = shadow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
const slab = (w, h, d, round = 0.04) => new RoundedBoxGeometry(w, h, d, 2, Math.min(round, Math.min(w, h, d) * 0.45));
const _m = new THREE.Object3D();
function many(scene, geometry, material, items, shadow = true) {
  const mesh = new THREE.InstancedMesh(geometry, material, items.length);
  items.forEach((t, i) => {
    _m.position.set(t.x, t.y, t.z);
    _m.rotation.set(t.rx ?? 0, t.ry ?? 0, t.rz ?? 0);
    _m.scale.set(t.sx ?? 1, t.sy ?? 1, t.sz ?? 1);
    _m.updateMatrix();
    mesh.setMatrixAt(i, _m.matrix);
  });
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}
// แผ่นแบนจากจุดขอบ [x, z] นอนบนพื้น
function sheet(points, height = 0) {
  const shape = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)));
  const g = height ? new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false, curveSegments: 1 }) : new THREE.ShapeGeometry(shape);
  return g.rotateX(-Math.PI / 2);
}
// ---------- พื้น ----------
// ขอบลาน: พัดด้านคนดู แล้วสอบเข้าหาข้างเวที
function terraceEdge(grow) {
  const points = [];
  for (let a = -46; a <= 46; a += 2) {
    const near = Math.max(0, 1 - Math.abs(a) / 13), p = fan(FAN.edge + grow - near * 0.55, a); // เว้าเล็กน้อยรับลานแผ่นเสียง
    points.push([p.x, p.z]);
  }
  const side = [[8.55, 2.3], [8.15, 0.4], [8.1, -3], [8.1, -6.4], [7.5, -7.1]].map(([x, z]) => [x + grow, z - (z < -6 ? grow : 0)]);
  return [...points, ...side, ...side.toReversed().map(([x, z]) => [-x, z])];
}
function buildGround(scene, mats, floor) {
  const flat = { shadow: false };
  floor.push(
    put(scene, sheet(terraceEdge(0.24)), mats.CURB, 0, LAYER.curb, 0, flat),
    put(scene, sheet(terraceEdge(0)), mats.PAVE, 0, LAYER.pave, 0, flat),
  );
  // พรมหนาพอให้เห็นขอบ แต่เตี้ยกว่าก้าวเดิน จึงไม่ต้องแก้พื้นรับเท้า
  const rug = (at, r, tones) => {
    put(scene, new THREE.CylinderGeometry(r, r + 0.01, 0.018, 72), cloth(0xe2cfae), at.x, 0.01, at.z, flat);
    floor.push(put(scene, new THREE.CircleGeometry(r - 0.02, 72).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: rugTexture(tones) }), at.x, LAYER.floor + 0.003, at.z, flat)); // ต่ำกว่าเงาใต้เท้า (0.025) เงาจึงไม่จมพรม
  };
  rug(RUG, RUG.r, ['#a8583c', '#e8d5b3', '#66774a']);
  for (const n of NOOKS) rug(n, 1.75, n.side < 0 ? ['#66774a', '#e8d5b3', '#c79a4b'] : ['#55707a', '#e8d5b3', '#a8583c']);
}
// ลายพรมทอ: วงซ้อนกับลูกคลื่นรอบขอบ แล้วขีดเส้นด้ายบาง ๆ ให้ไม่ดูเป็นแผ่นเรียบ
export function rugTexture([main, cream, accent]) {
  const c = Object.assign(document.createElement('canvas'), { width: 1024, height: 1024 }), g = c.getContext('2d');
  const disc = (r, color) => { g.fillStyle = color; g.beginPath(); g.arc(512, 512, r, 0, 7); g.fill(); };
  const ring = (n, r, size, color) => { g.fillStyle = color; for (let i = 0; i < n; i += 1) { const a = i / n * Math.PI * 2; g.beginPath(); g.arc(512 + Math.cos(a) * r, 512 + Math.sin(a) * r, size, 0, 7); g.fill(); } };
  disc(512, cream);
  disc(484, main);
  ring(40, 484, 30, cream);
  disc(396, cream);
  disc(380, accent);
  ring(28, 326, 17, cream);
  disc(272, cream);
  disc(256, main);
  ring(16, 196, 24, cream);
  ring(16, 196, 11, accent);
  disc(132, cream);
  disc(116, accent);
  ring(8, 66, 20, cream);
  disc(26, cream);
  g.lineWidth = 2;
  for (let r = 6; r < 510; r += 7) { g.strokeStyle = r % 2 ? 'rgba(60,35,20,0.10)' : 'rgba(255,248,232,0.10)'; g.beginPath(); g.arc(512, 512, r, 0, 7); g.stroke(); }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

// ---------- เวที ----------
function buildPlatform(scene, { mats, floor }) {
  const front = Array.from({ length: 25 }, (_, i) => { const x = PLATFORM.hx * (1 - i / 12); return [x, platformEdge(x)]; });
  const outline = [[-PLATFORM.hx, PLATFORM.z0], [PLATFORM.hx, PLATFORM.z0], ...front];
  const grow = outline.map(([x, z], i) => [x * 1.012, i < 2 ? z : z + 0.05]);
  put(scene, sheet(outline.toReversed(), PLATFORM.h - 0.05), mats.WOOD);
  floor.push(put(scene, sheet(grow.toReversed(), 0.05), mats.DECKM, 0, PLATFORM.h - 0.05, 0));
  // ขั้นบันไดกลาง ตรงกับทางเดินจากลานแผ่นเสียง
  const step = Array.from({ length: 9 }, (_, i) => { const x = 1.3 * (1 - i / 4); return [x, platformEdge(x)]; });
  put(scene, sheet([...step.map(([x, z]) => [x, z + 0.36]).toReversed(), ...step].toReversed(), PLATFORM.h / 2), mats.WOODX);
}

// ซุ้มหลังจอ: วงโค้งไม้ซ้อนสามชั้น ชั้นนอกยื่นหน้ากว่า เสียงจึงพุ่งออกหาคนดูและตัวซุ้มไม่บังจอจากกล้องสูง
const ARCH = { n: 2.5, z: -6.75 };
function archPoint(rx, ry, t) {
  const c = Math.cos(t), s = Math.sin(t), k = 2 / ARCH.n;
  return [Math.sign(c) * Math.abs(c) ** k * rx, Math.abs(s) ** k * ry];
}
const archLine = (rx, ry, steps = 44) => Array.from({ length: steps + 1 }, (_, i) => new THREE.Vector2(...archPoint(rx, ry, Math.PI * i / steps)));
function buildShell(scene, { mats, bulb, blocks }) {
  const back = new THREE.Shape(archLine(3.95, 4.45));
  put(scene, new THREE.ExtrudeGeometry(back, { depth: 0.12, bevelEnabled: false }), withSurface(soft(0x2a3145), 'wood'), 0, 0, -6.98);
  // ระแนงแนวตั้งหลังจอ ให้ผนังไม่โล่ง
  const slats = Array.from({ length: 25 }, (_, i) => -3.6 + i * 0.3).map((x) => ({ x, h: 4.4 * (1 - Math.abs(x / 3.95) ** ARCH.n) ** (1 / ARCH.n) }));
  many(scene, new THREE.BoxGeometry(0.09, 1, 0.07), mats.WOOD, slats.map(({ x, h }) => ({ x, y: h / 2, z: -6.83, sy: h })));
  const points = [];
  [[3.9, 4.4, 0.42], [4.42, 4.92, 0.62], [4.94, 5.44, 0.84]].forEach(([rx, ry, depth], k) => {
    const shape = new THREE.Shape([...archLine(rx + 0.52, ry + 0.52), ...archLine(rx, ry).toReversed()]);
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 1 });
    put(scene, g, k === 1 ? mats.PLANKZ : mats.WOODX, 0, 0, -7.0 - k * 0.012);
    // หลอดไฟเรียงตามขอบในของแต่ละชั้น
    for (let i = 1; i < 26; i += 1) {
      const [x, y] = archPoint(rx + 0.12, ry + 0.12, Math.PI * i / 26);
      points.push({ x, y, z: -7 + depth + 0.05 });
    }
  });
  many(scene, new THREE.SphereGeometry(0.05, 8, 6), bulb, points, false);
  // กรอบจอ (จอ 4.44 × 2.5 ม. ที่ y 0.45–2.95 คือ MV ใน lounge.js ห้ามขยับ)
  put(scene, slab(4.84, 2.86, 0.4, 0.05), soft(0x181425), 0, 1.7, -6.47);
  blocks.push({ box: true, x: 0, z: -6.7, hx: 2.5, hz: 0.42, h: 4 });
  for (const side of [-1, 1]) blocks.push({ box: true, x: side * 4.1, z: -6.85, hx: 1.7, hz: 0.3, h: 4 });
}

// ลำโพงไม้สองข้างเวที ดอกเต้นตามเพลง
// cone = group ที่ lounge.js ขยาย x/y ตามจังหวะเพลง ต้องไม่ได้หมุนเอง ไม่งั้นแกนที่ขยายจะเพี้ยน
function buildSpeaker(side, mats) {
  const g = new THREE.Group();
  put(g, slab(1, 1.36, 0.8), mats.WOOD, 0, 0.68, 0);
  put(g, slab(0.88, 1.24, 0.05, 0.02), cloth(0x24211f), 0, 0.68, 0.39);
  const paper = new THREE.MeshLambertMaterial({ color: 0x5a6988, side: THREE.DoubleSide });
  const driver = (r, y) => {
    const d = new THREE.Group();
    d.position.set(0, y, 0.415);
    put(d, new THREE.TorusGeometry(r, r * 0.13, 8, 28), soft(0x262b44));
    put(d, new THREE.CylinderGeometry(r * 0.92, r * 0.3, r * 0.4, 28, 1, true).rotateX(-Math.PI / 2), paper, 0, 0, -r * 0.18);
    put(d, new THREE.SphereGeometry(r * 0.28, 12, 8).scale(1, 1, 0.5), soft(0x8b9bb4), 0, 0, -r * 0.3);
    g.add(d);
    return d;
  };
  const cone = driver(0.3, 0.86);
  driver(0.15, 0.32);
  g.position.set(side * 6.55, 0, -5.45);
  g.rotation.y = -side * 0.3;
  return { cone, box: g };
}
// ของบนเวที: โต๊ะดีเจซ้าย มุมนักร้องขวา เว้นช่วงกลางไว้ให้จอ
function buildInstruments(scene, { mats, blocks }) {
  const y = PLATFORM.h, desk = new THREE.Group(), dark = soft(0x24283a);
  desk.position.set(-3.75, y, -4.75);
  desk.rotation.y = 0.3;
  put(desk, slab(1.5, 0.62, 0.5), mats.WOODX, 0, 0.31, 0);
  put(desk, slab(1.66, 0.05, 0.62, 0.02), mats.PLANKZ, 0, 0.645, 0);
  const vinyl = new THREE.MeshStandardMaterial({ color: 0x15131c, roughness: 0.35, metalness: 0.2 }), label = soft(0xe07a5f);
  for (const s of [-1, 1]) {
    put(desk, slab(0.48, 0.06, 0.46, 0.02), dark, s * 0.52, 0.7, 0);
    put(desk, new THREE.CylinderGeometry(0.19, 0.19, 0.02, 32), vinyl, s * 0.54, 0.74, 0.01);
    put(desk, new THREE.CylinderGeometry(0.06, 0.06, 0.024, 20), label, s * 0.54, 0.741, 0.01);
    put(desk, new THREE.BoxGeometry(0.014, 0.014, 0.24), mats.METAL, s * 0.52 + 0.17, 0.76, -0.04, { ry: 0.35 });
  }
  put(desk, slab(0.42, 0.08, 0.44, 0.02), dark, 0, 0.71, 0);
  const knobs = [-0.12, -0.04, 0.04, 0.12].flatMap((x) => [-0.12, -0.03, 0.06].map((z) => new THREE.CylinderGeometry(0.014, 0.016, 0.03, 8).translate(x, 0.765, z)));
  put(desk, mergeGeometries(knobs), soft(0xe9dcc0), 0, 0, 0, { shadow: false });
  scene.add(desk);
  blocks.push({ box: true, x: -3.75, z: -4.75, hx: 0.75, hz: 0.45, y0: y, h: 0.98 });
  // ไมค์ ลำโพงกีตาร์ และกีตาร์บนขาตั้ง
  const mic = [new THREE.CylinderGeometry(0.17, 0.18, 0.025, 20).translate(0, 0.012, 0), new THREE.CylinderGeometry(0.012, 0.014, 0.98, 8).translate(0, 0.5, 0), new THREE.CylinderGeometry(0.018, 0.024, 0.15, 10).rotateX(1.1).translate(0, 1.0, 0.05), new THREE.SphereGeometry(0.036, 12, 8).translate(0, 1.035, 0.125)];
  put(scene, mergeGeometries(mic), mats.METAL, 3.1, y, -4.05);
  const amp = new THREE.Group();
  amp.position.set(4.15, y, -5.55);
  amp.rotation.y = -0.35;
  put(amp, slab(0.78, 0.66, 0.36), cloth(0x3b2f28), 0, 0.34, 0);
  put(amp, slab(0.68, 0.42, 0.03, 0.01), cloth(LINEN), 0, 0.26, 0.18);
  put(amp, slab(0.68, 0.08, 0.03, 0.01), soft(0xc89a3c), 0, 0.56, 0.18);
  scene.add(amp);
  scene.add(buildGuitar(mats, y));
  blocks.push({ box: false, x: 4.15, z: -5.55, r: 0.42, y0: y, h: 0.98 }, { box: false, x: 3.1, z: -4.05, r: 0.06, y0: y, h: 1.3 }, { box: false, x: 4.35, z: -4.55, r: 0.2, y0: y, h: 1.2 });
}
function buildGuitar(mats, y) {
  const g = new THREE.Group();
  g.position.set(4.35, y, -4.55);
  g.rotation.set(-0.2, -0.5, 0, 'YXZ');
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(0.22, 0, 0.23, 0.24, 0.13, 0.28);
  shape.bezierCurveTo(0.17, 0.42, 0.12, 0.46, 0, 0.46);
  shape.bezierCurveTo(-0.12, 0.46, -0.17, 0.42, -0.13, 0.28);
  shape.bezierCurveTo(-0.23, 0.24, -0.22, 0, 0, 0);
  put(g, new THREE.ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 2 }), new THREE.MeshStandardMaterial({ color: 0xc0692f, roughness: 0.35 }), 0, 0.12, 0);
  put(g, new THREE.CylinderGeometry(0.045, 0.045, 0.012, 20).rotateX(Math.PI / 2), soft(0x1c1512), 0, 0.42, 0.095);
  put(g, new THREE.BoxGeometry(0.045, 0.5, 0.03), soft(0x4a2f20), 0, 0.8, 0.075);
  put(g, new THREE.BoxGeometry(0.075, 0.13, 0.03), soft(0x4a2f20), 0, 1.1, 0.065, { rx: -0.15 });
  for (const s of [-1, 1]) put(g, new THREE.CylinderGeometry(0.012, 0.012, 0.62, 6), mats.METAL, s * 0.13, 0.27, -0.07, { rz: s * 0.25, rx: 0.2 });
  put(g, new THREE.BoxGeometry(0.3, 0.02, 0.14), mats.METAL, 0, 0.1, 0.03);
  return g;
}

// ---------- ที่นั่ง ----------
// โซฟาไม้สองที่: หน้าเบาะอยู่ที่ SOFA_TOP พนักเอนรับหลัง
function buildSofas(scene, { mats, blocks }) {
  const fabrics = [cloth(LINEN), cloth(MOSS), cloth(CLAY)];
  for (const s of SOFAS) {
    const g = new THREE.Group();
    g.position.set(s.x, 0, s.z);
    g.rotation.y = s.ry;
    const legs = [-1.14, 1.14].flatMap((x) => [-0.4, 0.36].map((z) => new THREE.BoxGeometry(0.09, 0.2, 0.09).translate(x, 0.1, z)));
    put(g, mergeGeometries(legs), mats.WOOD);
    put(g, slab(2.5, 0.1, 0.92, 0.03), mats.WOODX, 0, 0.2, -0.02);
    for (const x of [-1.25, 1.25]) put(g, slab(0.12, 0.5, 0.94, 0.04), mats.WOOD, x, 0.36, -0.02);
    put(g, slab(2.5, 0.62, 0.08, 0.03), mats.WOODX, 0, 0.5, -0.47, { rx: -0.12 });
    [-0.6, 0.6].forEach((x, i) => {
      put(g, slab(1.17, 0.14, 0.8, 0.06), fabrics[0], x, SOFA_TOP - 0.065, 0.04);
      put(g, slab(1.12, 0.46, 0.16, 0.07), fabrics[i + 1], x, 0.58, -0.33, { rx: -0.17 });
    });
    scene.add(g);
    for (const x of [-0.95, -0.32, 0.32, 0.95]) blocks.push({ box: false, x: s.x + Math.cos(s.ry) * x, z: s.z - Math.sin(s.ry) * x, r: 0.42, h: 0.8 });
  }
}
// บีนแบ็กทรงหยดน้ำ มีแอ่งตรงที่นั่งและส่วนสูงด้านหลังให้พิง
export function beanbagGeometry() {
  const g = new THREE.SphereGeometry(0.56, 30, 20), P = g.attributes.position;
  for (let i = 0; i < P.count; i += 1) {
    const x = P.getX(i), z = P.getZ(i);
    let y = Math.max(-0.2, P.getY(i) * 0.72) + 0.2;
    const back = THREE.MathUtils.smoothstep(-z, 0.02, 0.42), dent = Math.exp(-(x * x) / 0.07 - Math.max(0, 0.02 - z) ** 2 / 0.05); // แอ่งเปิดออกด้านหน้าให้ขาพาดลงได้
    if (y > 0.2) y += back * 0.3 * (y - 0.2) / 0.4 - dent * 0.32;
    P.setXYZ(i, x * (1 - back * 0.12), y, z > 0 ? z * 0.78 : z - back * 0.05);
  }
  g.computeVertexNormals();
  return g;
}
function buildBeanbags(scene, blocks) {
  const g = beanbagGeometry();
  for (const b of BEANBAGS) {
    put(scene, g, cloth(b.side < 0 ? MOSS : CLAY), b.x, 0, b.z, { ry: b.ry });
    blocks.push({ box: false, x: b.x, z: b.z, r: 0.45, h: 0.7 });
  }
}
// มุมคุย: โต๊ะเตี้ยกับถ้วยสองใบ คนที่นั่งบีนแบ็กเอื้อมถึง
function buildNooks(scene, { mats, blocks }) {
  for (const n of NOOKS) {
    const g = new THREE.Group();
    g.position.set(n.x, 0, n.z);
    g.rotation.y = n.ry;
    put(g, new THREE.CylinderGeometry(0.42, 0.42, 0.05, 40), mats.WOODX, 0, 0.33, 0);
    put(g, new THREE.CylinderGeometry(0.06, 0.2, 0.3, 16), mats.WOOD, 0, 0.16, 0);
    for (const [x, z, color] of [[0.17, 0.1, LINEN], [-0.16, -0.08, CLAY]]) {
      put(g, new THREE.CylinderGeometry(0.052, 0.042, 0.1, 20), soft(color), x, 0.405, z);
      put(g, new THREE.CylinderGeometry(0.044, 0.044, 0.006, 20), soft(0x4a2f20), x, 0.453, z, { shadow: false });
    }
    scene.add(g);
    blocks.push({ box: false, x: n.x, z: n.z, r: 0.4, h: 0.42 });
  }
}

// ---------- รอบลาน ----------
// บูธเสียงอยู่ข้างแถวที่นั่ง เห็นเวทีเต็มแต่ไม่กินทางเดินกลางและไม่บังใคร
function buildSoundDesk(scene, { mats, blocks }) {
  const p = fan(10.35, -54), g = new THREE.Group(), dark = soft(0x24283a);
  g.position.set(p.x, 0, p.z);
  g.rotation.y = p.ry;
  for (const x of [-0.62, 0.62]) put(g, slab(0.08, 0.62, 0.5, 0.02), mats.WOOD, x, 0.31, 0);
  put(g, slab(1.36, 0.42, 0.05, 0.02), mats.WOODX, 0, 0.4, 0.22);
  put(g, slab(1.5, 0.05, 0.62, 0.02), mats.PLANKZ, 0, 0.645, 0);
  put(g, slab(1, 0.09, 0.46, 0.02), dark, -0.12, 0.72, 0, { rx: -0.12 });
  const caps = Array.from({ length: 12 }, (_, i) => new THREE.BoxGeometry(0.028, 0.022, 0.05).translate(-0.55 + i * 0.078, 0.775, (i * 7 % 5) * 0.035 - 0.12));
  put(g, mergeGeometries(caps), soft(0xe9dcc0), 0, 0, 0, { shadow: false });
  put(g, slab(0.34, 0.24, 0.02, 0.01), dark, 0.58, 0.82, 0.1, { rx: -0.25, ry: Math.PI });
  scene.add(g);
  for (const x of [-0.5, 0, 0.5]) blocks.push({ box: false, x: p.x + Math.cos(p.ry) * x, z: p.z - Math.sin(p.ry) * x, r: 0.34, h: 0.75 });
}
// กระถางไม้พุ่มปิดหัวท้ายแถว บอกว่าตรงไหนเป็นทางเข้า
const PLANTERS = [-1, 1].flatMap((s) => [{ ...fan(11.85, s * 48.5), r: 0.5 }, { ...fan(10.2, s * 45.6), r: 0.4 }, { x: s * 6.1, z: -3.55, r: 0.42 }]);
function buildPlanters(scene, { mats, shrub, blocks }) {
  const pot = new THREE.LatheGeometry([[0.001, 0], [0.74, 0], [0.98, 0.82], [1.08, 0.84], [1.08, 1], [0.92, 1], [0.88, 0.86], [0.001, 0.84]].map(([r, y]) => new THREE.Vector2(r, y)), 24);
  many(scene, pot, mats.CURB, PLANTERS.map((p) => ({ x: p.x, y: 0, z: p.z, sx: p.r, sy: 0.42, sz: p.r })));
  shrub(PLANTERS.map((p, i) => ({ x: p.x, y: 0.26, z: p.z, ry: i * 1.7, s: p.r * 1.05 })));
  for (const p of PLANTERS) blocks.push({ box: false, x: p.x, z: p.z, r: p.r * 1.05, h: 0.9 });
}
// เสาไฟสองต้นขนาบปากทางเดินกลาง ทำหน้าที่เป็นประตูลาน
function buildGateLamps(scene, { mats, blocks, bulb }) {
  const at = [-1, 1].map((s) => ({ x: s * 2.55, z: 7 }));
  const cage = [0, 1, 2, 3].map((i) => new THREE.CylinderGeometry(0.012, 0.012, 0.4, 5).translate(Math.cos(i * Math.PI / 2 + 0.785) * 0.15, 2.78, Math.sin(i * Math.PI / 2 + 0.785) * 0.15));
  const iron = mergeGeometries([...cage, new THREE.CylinderGeometry(0.19, 0.16, 0.05, 8).translate(0, 2.57, 0), new THREE.ConeGeometry(0.27, 0.2, 8).translate(0, 3.07, 0)]);
  many(scene, new THREE.CylinderGeometry(0.17, 0.21, 0.22, 12), mats.CURB, at.map((p) => ({ ...p, y: 0.1 })));
  many(scene, new THREE.CylinderGeometry(0.065, 0.085, 2.5, 12), mats.WOOD, at.map((p) => ({ ...p, y: 1.3 })));
  many(scene, iron, mats.METAL, at.map((p) => ({ ...p, y: 0 })));
  many(scene, new THREE.CylinderGeometry(0.115, 0.1, 0.32, 12), bulb, at.map((p) => ({ ...p, y: 2.77 })), false);
  return at.map((p) => {
    const light = new THREE.PointLight(0xffc56b, 6, 9, 1.6);
    light.position.set(p.x, 2.6, p.z);
    scene.add(light);
    blocks.push({ box: false, x: p.x, z: p.z, r: 0.15 });
    return { light, bulb };
  });
}

function addContacts(scene) {
  const c = createContacts(scene), y = LAYER.contact;
  for (const s of SOFAS) c.still(s.x, y, s.z, 2.4, 2.9, true);
  for (const b of BEANBAGS) c.still(b.x, 0.023, b.z, 1.8, 1.8, true); // บางใบวางบนพรม เงาต้องอยู่เหนือพรม
  for (const n of NOOKS) c.still(n.x, 0.023, n.z, 1.2, 1.2, true);
  for (const side of [-1, 1]) {
    c.still(side * 6.55, y, -5.8, 2, 2.4);
    c.still(side * 2.55, y, 7, 0.9, 0.9, true);
  }
  for (const p of PLANTERS) c.still(p.x, y, p.z, p.r * 3.1, p.r * 3.1, true);
}

export function buildStage(scene, { blocks, seats, mats, shrub, floor }) {
  const bulb = new THREE.MeshBasicMaterial({ color: 0xfee761 }); // สว่างตามเวลาจริง (lounge-sky.js)
  const kit = { blocks, mats, shrub, floor, bulb };
  buildGround(scene, mats, floor);
  buildPlatform(scene, kit);
  buildShell(scene, kit);
  buildInstruments(scene, kit);
  buildSofas(scene, kit);
  buildBeanbags(scene, blocks);
  buildNooks(scene, kit);
  buildSoundDesk(scene, kit);
  buildPlanters(scene, kit);
  const lamps = buildGateLamps(scene, kit);
  const speakers = [-1, 1].map((side) => {
    const speaker = buildSpeaker(side, mats);
    speaker.box.userData.live = speaker.cone.userData.live = true; // ขยายตามจังหวะเพลง
    scene.add(speaker.box);
    return speaker;
  });
  addContacts(scene);
  // จุดกดนั่ง (มองไม่เห็น แต่ raycast โดน)
  const hidden = new THREE.MeshBasicMaterial({ visible: false });
  const hit = new THREE.CylinderGeometry(0.5, 0.5, 0.9, 10);
  const seatHits = seats.map((seat, index) => {
    const mesh = new THREE.Mesh(hit, hidden);
    mesh.position.set(seat.x, seat.y + 0.45, seat.z);
    mesh.userData.seat = index;
    scene.add(mesh);
    return mesh;
  });
  return { speakers, seatHits, lamps };
}
