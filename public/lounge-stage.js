// ลานเวที: ซุ้มไม้โค้งซ้อนชั้นรับจอ พื้นเวทียก หอลำโพงและไฟ ฟลอร์เต้น แล้วไล่ที่นั่งเป็นรูปพัดหันหาเวที
// ตำแหน่งทุกอย่างคำนวณจาก lounge-terrain.js (FAN, BENCHES, SOFAS, PLATFORM) จุดนั่งกับของที่เห็นจึงตรงกันเสมอ
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { withSurface } from './lounge-surface.js';
import { createContacts } from './lounge-contact.js';
import { BEANBAGS, BENCH_TOP, BENCHES, FAN, fan, PLATFORM, platformEdge, RISER, SOFA_TOP, SOFAS } from './lounge-terrain.js';

const RAD = Math.PI / 180;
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
const sector = (r0, r1, a0, a1, steps = 20) => {
  const at = (r, i) => { const p = fan(r, a0 + (a1 - a0) * i / steps); return [p.x, p.z]; };
  return [...Array.from({ length: steps + 1 }, (_, i) => at(r1, i)), ...Array.from({ length: steps + 1 }, (_, i) => at(r0, steps - i))];
};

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
    put(scene, new THREE.CircleGeometry(3.55, 64).rotateX(-Math.PI / 2), mats.TILE, 0, LAYER.floor, 0.6, flat),
  );
  // วงขอบฟลอร์กับร่องไฟบอกแนวทางเดินกลาง
  const ring = (r0, r1) => new THREE.RingGeometry(r0, r1, 72).rotateX(-Math.PI / 2);
  put(scene, ring(3.55, 3.75), mats.WOOD, 0, LAYER.floor + 0.004, 0.6, flat);
  for (const side of [-1, 1]) {
    const points = sector(RISER.r0, RISER.r1, side * RISER.a0 / RAD, side * RISER.a1 / RAD);
    floor.push(put(scene, sheet(side > 0 ? points : points.toReversed(), RISER.h - 0.05), mats.BRICK, 0, 0, 0));
    const lip = sector(RISER.r0 - 0.05, RISER.r1 + 0.05, side * (RISER.a0 / RAD - 0.3), side * (RISER.a1 / RAD + 0.3));
    floor.push(put(scene, sheet(side > 0 ? lip : lip.toReversed(), 0.05), mats.CURB, 0, RISER.h - 0.05, 0));
  }
}

// ---------- เวที ----------
function buildPlatform(scene, { mats, bulb, floor }) {
  const front = Array.from({ length: 25 }, (_, i) => { const x = PLATFORM.hx * (1 - i / 12); return [x, platformEdge(x)]; });
  const outline = [[-PLATFORM.hx, PLATFORM.z0], [PLATFORM.hx, PLATFORM.z0], ...front];
  const grow = outline.map(([x, z], i) => [x * 1.012, i < 2 ? z : z + 0.05]);
  put(scene, sheet(outline.toReversed(), PLATFORM.h - 0.05), mats.WOOD);
  floor.push(put(scene, sheet(grow.toReversed(), 0.05), mats.DECKM, 0, PLATFORM.h - 0.05, 0));
  // ขั้นบันไดกลาง ตรงกับทางเดินจากลานแผ่นเสียง
  const step = Array.from({ length: 9 }, (_, i) => { const x = 1.3 * (1 - i / 4); return [x, platformEdge(x)]; });
  put(scene, sheet([...step.map(([x, z]) => [x, z + 0.36]).toReversed(), ...step].toReversed(), PLATFORM.h / 2), mats.WOODX);
  // ไฟขอบเวทีซ่อนใต้ขอบพื้น
  const lights = Array.from({ length: 24 }, (_, i) => { const x = -4.9 + i * 9.8 / 23; return { x, y: 0.19, z: platformEdge(x) + 0.03 }; }).filter((t) => Math.abs(t.x) > 1.4);
  many(scene, new THREE.SphereGeometry(0.035, 8, 6), bulb, lights, false);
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

// ลำโพง: ตู้พื้นหน้าหอ (ดอกเต้นตามเพลง) + ชุดแขวนเรียงโค้งยิงข้ามหัวคนข้างหน้าไปถึงแถวหลัง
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
const TOWER = { x: 6.55, z: -6.35, h: 4.9, w: 0.5 };
function trussGeometry(length) {
  const parts = [], w = TOWER.w / 2;
  for (const x of [-w, w]) for (const z of [-w, w]) parts.push(new THREE.CylinderGeometry(0.03, 0.03, length, 7).translate(x, length / 2, z));
  const bays = Math.round(length / 0.62), rise = length / bays, lean = Math.atan2(TOWER.w, rise), brace = Math.hypot(TOWER.w, rise);
  for (let i = 0; i < bays; i += 1) for (let k = 0; k < 4; k += 1) {
    const a = k * Math.PI / 2, g = new THREE.CylinderGeometry(0.014, 0.014, brace, 5).rotateZ(i % 2 ? lean : -lean).translate(0, (i + 0.5) * rise, w).rotateY(a);
    parts.push(g, new THREE.CylinderGeometry(0.014, 0.014, TOWER.w, 5).rotateZ(Math.PI / 2).translate(0, (i + 1) * rise, w).rotateY(a));
  }
  return mergeGeometries(parts);
}
function buildTowers(scene, { mats, blocks }) {
  many(scene, trussGeometry(TOWER.h), mats.METAL, [-1, 1].map((s) => ({ x: s * TOWER.x, y: 0.1, z: TOWER.z })));
  many(scene, slab(0.95, 0.12, 0.95), mats.CURB, [-1, 1].map((s) => ({ x: s * TOWER.x, y: 0.06, z: TOWER.z })));
  const hung = [-1, 1].flatMap((s) => Array.from({ length: 5 }, (_, i) => ({ x: s * TOWER.x - s * 0.1, y: 4.5 - i * 0.29, z: TOWER.z + 0.62 - i * i * 0.014, ry: -s * 0.3, rx: 0.05 + i * 0.075 })));
  many(scene, slab(0.86, 0.27, 0.42, 0.03), withSurface(soft(0x2a2622), 'fabric'), hung);
  many(scene, new THREE.CylinderGeometry(0.018, 0.018, 0.75, 6).rotateX(Math.PI / 2), mats.METAL, [-1, 1].flatMap((s) => [-0.22, 0.22].map((d) => ({ x: s * (TOWER.x - 0.1) + d, y: 4.72, z: TOWER.z + 0.35 }))));
  for (const s of [-1, 1]) blocks.push({ box: true, x: s * TOWER.x, z: TOWER.z, hx: 0.42, hz: 0.42, h: 5 }, { box: false, x: s * 6.55, z: -5.45, r: 0.56, h: 1.36 });
}

// ไฟเวที: โคมส่องสี่ดวงบนหอ ลำแสงติดเฉพาะตอนเพลงเล่น สีชุดเดียวกับไฟฟลอร์
const BEAM_COLORS = [0x22c55e, 0x2ce8f5, 0xb55088, 0xfee761];
const BEAM = { len: 7.6, r: 1.15 };
function buildBeams(scene, mats) {
  const heads = [-1, 1].flatMap((s) => [[0.12, 2.1, -3.2], [-0.12, 0.8, 0.9]].map(([dx, tx, tz], k) => ({ from: new THREE.Vector3(s * (TOWER.x - 0.32 - k * 0.1), 4.95 - k * 0.42, TOWER.z + 0.38 + dx), to: new THREE.Vector3(s * tx, 0, tz) })));
  const aim = new THREE.Object3D(), up = new THREE.Vector3(0, -1, 0);
  const cans = [], cones = [];
  for (const { from, to } of heads) {
    aim.quaternion.setFromUnitVectors(up, to.clone().sub(from).normalize());
    const e = new THREE.Euler().setFromQuaternion(aim.quaternion);
    cans.push({ x: from.x, y: from.y, z: from.z, rx: e.x, ry: e.y, rz: e.z });
    cones.push({ ...cans.at(-1), sy: from.distanceTo(to) / BEAM.len });
  }
  many(scene, mergeGeometries([new THREE.CylinderGeometry(0.1, 0.15, 0.3, 14), new THREE.TorusGeometry(0.15, 0.02, 6, 16).rotateX(Math.PI / 2).translate(0, -0.15, 0)]), mats.METAL, cans);
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying float vK; varying vec3 vC; void main(){ vK = uv.y; vC = instanceColor; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying float vK; varying vec3 vC; void main(){ gl_FragColor = vec4(vC, 0.16 * vK * vK); }',
  });
  const rays = many(scene, new THREE.CylinderGeometry(0.12, BEAM.r, BEAM.len, 28, 1, true).translate(0, -BEAM.len / 2, 0), material, cones, false);
  const color = new THREE.Color(), dark = new THREE.Color(0);
  rays.renderOrder = 7;
  return (level, beat, phase) => {
    rays.visible = level > 0;
    if (!level) return;
    for (let i = 0; i < heads.length; i += 1) {
      const wave = 0.6 + 0.4 * Math.cos((phase - i * 0.25) * Math.PI * 2);
      rays.setColorAt(i, color.setHex(BEAM_COLORS[(beat + i) % 4]).lerp(dark, 1 - level * wave));
    }
    rays.instanceColor.needsUpdate = true;
  };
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
// โซฟาไม้สามที่: หน้าเบาะอยู่ที่ SOFA_TOP พนักเอนรับหลัง
function buildSofas(scene, { mats, blocks }) {
  const fabrics = [cloth(LINEN), cloth(MOSS), cloth(CLAY)];
  for (const s of SOFAS) {
    const g = new THREE.Group();
    g.position.set(s.x, 0, s.z);
    g.rotation.y = s.ry;
    const legs = [-1.75, 0, 1.75].flatMap((x) => [-0.4, 0.36].map((z) => new THREE.BoxGeometry(0.09, 0.2, 0.09).translate(x, 0.1, z)));
    put(g, mergeGeometries(legs), mats.WOOD);
    put(g, slab(3.72, 0.1, 0.92, 0.03), mats.WOODX, 0, 0.2, -0.02);
    for (const x of [-1.86, 1.86]) put(g, slab(0.12, 0.5, 0.94, 0.04), mats.WOOD, x, 0.36, -0.02);
    put(g, slab(3.72, 0.62, 0.08, 0.03), mats.WOODX, 0, 0.5, -0.47, { rx: -0.12 });
    [-1.2, 0, 1.2].forEach((x, i) => {
      put(g, slab(1.17, 0.14, 0.8, 0.06), fabrics[0], x, SOFA_TOP - 0.065, 0.04);
      put(g, slab(1.12, 0.46, 0.16, 0.07), fabrics[i === 1 ? 2 : 1], x, 0.58, -0.33, { rx: -0.17 });
    });
    scene.add(g);
    for (const x of [-1.55, -0.95, -0.32, 0.32, 0.95, 1.55]) blocks.push({ box: false, x: s.x + Math.cos(s.ry) * x, z: s.z - Math.sin(s.ry) * x, r: 0.42, h: 0.8 });
  }
}
// บีนแบ็กทรงหยดน้ำ มีแอ่งตรงที่นั่งและส่วนสูงด้านหลังให้พิง
function beanbagGeometry() {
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
// ม้านั่งโค้ง: แผ่นไม้สามซี่บนแท่นหิน
function buildBenches(scene, { mats, blocks }) {
  const stands = [], planks = [];
  for (const b of BENCHES) for (const side of [-1, 1]) {
    for (const [r0, r1] of [[-0.27, -0.11], [-0.08, 0.08], [0.11, 0.27]]) {
      const points = sector(b.r + r0, b.r + r1, side * b.a0, side * b.a1, 16);
      planks.push(sheet(side > 0 ? points : points.toReversed(), 0.06).translate(0, b.y + BENCH_TOP - 0.06, 0));
    }
    for (let i = 0; i < 4; i += 1) {
      const p = fan(b.r, side * (b.a0 + 1.6 + (b.a1 - b.a0 - 3.2) * i / 3));
      stands.push({ x: p.x, y: b.y + (BENCH_TOP - 0.06) / 2, z: p.z, ry: p.ry });
    }
    for (let a = b.a0 + 1; a <= b.a1; a += 2.2) blocks.push({ box: false, ...fan(b.r, side * a), r: 0.24, y0: b.y - 0.2, y1: b.y + BENCH_TOP });
  }
  put(scene, mergeGeometries(planks), mats.WOODX);
  many(scene, slab(0.24, BENCH_TOP - 0.06, 0.46, 0.03), mats.CURB, stands);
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
  for (const s of [...SOFAS, ...BEANBAGS]) c.still(s.x, y, s.z, s.side && Math.abs(s.x) > 4 ? 2.6 : 1.8, s.side && Math.abs(s.x) > 4 ? 4 : 1.8, true);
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
  buildTowers(scene, kit);
  buildInstruments(scene, kit);
  buildSofas(scene, kit);
  buildBeanbags(scene, blocks);
  buildBenches(scene, kit);
  buildSoundDesk(scene, kit);
  buildPlanters(scene, kit);
  const beams = buildBeams(scene, mats);
  const lamps = buildGateLamps(scene, kit);
  const speakers = [-1, 1].map((side) => {
    const speaker = buildSpeaker(side, mats);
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
  return { speakers, seatHits, lamps, beams };
}
