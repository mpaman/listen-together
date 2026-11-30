// ฉากสระตกปลา (Man 11-29 รอบ 29 "ให้ดูเหมือนตกปลาได้"): สะพานไม้ยื่นลงน้ำ · เงาปลาว่ายใต้น้ำ · ปลากระโดดเป็นระยะ
// + สายเบ็ด/ทุ่นของทุกคนที่กำลังตกปลา (คนอื่นเห็นด้วย คิดจุดทุ่นจากตำแหน่งยืนเหมือนกันทุกเครื่อง ไม่ต้องส่งพิกัดทุ่น)
// + โมเดลปลา/รองเท้าบูท ไว้ชูโชว์ตอนตกได้
import * as THREE from 'three';
import { FISH } from './lounge-fishing.js';
import { PIER, pondRho, POND_SHAPE } from './lounge-terrain.js';
import { withSurface } from './lounge-surface.js';

const WATER_Y = -0.25;
const DECK_Y = 0.02; // ผิวสะพาน (เท้ายืนที่ 0 จมนิดเดียวไม่เห็น)
const WOOD = [0x8f563b, 0x7a4a2f, 0x9c6544];
const CAST_DIST = 2.8; // เหวี่ยงทุ่นไปไกลจากตัวเท่านี้

const lam = (color) => new THREE.MeshLambertMaterial({ color });

// ---------- สะพานไม้ ----------
function buildPier(scene) {
  const g = new THREE.Group();
  const len = PIER.x1 - PIER.x0;
  const width = PIER.z1 - PIER.z0;
  // แผ่นไม้ตามขวาง เว้นร่องนิดๆ สีสลับ ให้ดูเป็นไม้ทีละแผ่น
  const plankW = 0.32;
  const count = Math.round(len / plankW);
  for (let i = 0; i < count; i += 1) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(plankW - 0.03, 0.07, width + (i % 3 === 0 ? 0.06 : 0)), withSurface(lam(WOOD[i % WOOD.length]), 'deck'));
    plank.position.set(PIER.x0 + (i + 0.5) * (len / count), DECK_Y - 0.035, (PIER.z0 + PIER.z1) / 2);
    plank.rotation.y = ((i * 37) % 7 - 3) * 0.006; // เบี้ยวนิดๆ ไม่ให้เป๊ะเหมือนพลาสติก
    plank.castShadow = true;
    plank.receiveShadow = true;
    g.add(plank);
  }
  // เสาปักลงน้ำ + คานข้าง
  const postMat = withSurface(lam(0x5d3a1f), 'wood');
  for (let x = PIER.x0 + 0.9; x <= PIER.x1 + 0.01; x += 1.1) {
    for (const z of [PIER.z0 + 0.05, PIER.z1 - 0.05]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 1.0, 8), postMat);
      post.position.set(Math.min(x, PIER.x1 - 0.06), -0.4, z);
      post.castShadow = true;
      g.add(post);
    }
  }
  for (const z of [PIER.z0 + 0.04, PIER.z1 - 0.04]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, 0.08), postMat);
    beam.position.set((PIER.x0 + PIER.x1) / 2, DECK_Y - 0.1, z);
    g.add(beam);
  }
  // เสาตะเกียงที่มุมปลายสะพาน (เรืองแสง → bloom ฟุ้ง ดูดีตอนกลางคืนของลาน)
  const lampPost = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.3, 8), postMat);
  lampPost.position.set(PIER.x1 - 0.12, DECK_Y + 0.65, PIER.z1 - 0.1);
  lampPost.castShadow = true;
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffd27a }));
  lamp.position.set(PIER.x1 - 0.12, DECK_Y + 1.36, PIER.z1 - 0.1);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.12, 8), lam(0x3e2731));
  cap.position.set(PIER.x1 - 0.12, DECK_Y + 1.5, PIER.z1 - 0.1);
  g.add(lampPost, lamp, cap);
  // ถังไม้ใส่ปลาวางต้นสะพาน
  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.15, 0.3, 12, 1, true), new THREE.MeshLambertMaterial({ color: 0x8f563b, side: THREE.DoubleSide }));
  bucket.position.set(PIER.x0 + 0.5, DECK_Y + 0.15, PIER.z0 + 0.22);
  const water = new THREE.Mesh(new THREE.CircleGeometry(0.16, 12), lam(0x2a8fb8));
  water.rotation.x = -Math.PI / 2;
  water.position.set(PIER.x0 + 0.5, DECK_Y + 0.24, PIER.z0 + 0.22);
  bucket.castShadow = true;
  g.add(bucket, water);
  scene.add(g);
}

// ---------- ปลา ----------
function fishShape() { // ตัวปลามองจากด้านบน: ลำตัวรี + หางสามเหลี่ยม (หัวชี้ +x)
  const s = new THREE.Shape();
  s.moveTo(0.3, 0);
  s.quadraticCurveTo(0.12, 0.11, -0.12, 0.05);
  s.lineTo(-0.28, 0.12);
  s.lineTo(-0.24, 0);
  s.lineTo(-0.28, -0.12);
  s.lineTo(-0.12, -0.05);
  s.quadraticCurveTo(0.12, -0.11, 0.3, 0);
  return s;
}

// ปลาตัวกลม 3 มิติ (ชูโชว์/กระโดด): ลำตัววงรี + หาง + ครีบหลัง + ตา · หัวชี้ +x
export function buildFishModel(kind) {
  const g = new THREE.Group();
  const spec = FISH.find((f) => f.kind === kind) ?? FISH[0];
  if (kind === 'boot') { // ตกได้รองเท้าบูท (มุก)
    const mat = lam(spec.color);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.3, 10), mat);
    leg.position.y = 0.12;
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.14), mat);
    foot.position.set(0.07, -0.05, 0);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.03, 0.15), lam(0x181425));
    sole.position.set(0.07, -0.11, 0);
    g.add(leg, foot, sole);
    return g;
  }
  const glow = spec.tier === 'legend';
  const mat = glow ? new THREE.MeshBasicMaterial({ color: spec.color }) : new THREE.MeshPhongMaterial({ color: spec.color, shininess: 60, specular: 0x666666 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 10), mat);
  body.scale.set(1.6, 0.85, 0.55);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.2, 4), mat);
  tail.rotation.z = Math.PI / 2;
  tail.scale.set(1, 1, 0.25);
  tail.position.x = -0.3;
  const fin = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.12, 4), mat);
  fin.position.set(0, 0.14, 0);
  fin.scale.set(1.4, 1, 0.2);
  g.add(body, tail, fin);
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), new THREE.MeshBasicMaterial({ color: 0x181425 }));
    eye.position.set(0.17, 0.04, side * 0.075);
    g.add(eye);
  }
  return g;
}

// จุดตกทุ่นของคนที่ยืนอยู่ (x, z): พุ่งไปทางกลางสระ CAST_DIST เมตร แต่ไม่เลยเข้าไปลึกเกิน (ให้อยู่ในน้ำแน่ๆ)
export function bobberSpot(x, z) {
  const dx = POND_SHAPE.x - x;
  const dz = POND_SHAPE.z - z;
  const d = Math.hypot(dx, dz) || 1;
  let bx = x + (dx / d) * CAST_DIST;
  let bz = z + (dz / d) * CAST_DIST;
  for (let i = 0; i < 6 && pondRho(bx, bz) > 0.8; i += 1) { // ยังอยู่ริมตื้น → ขยับเข้ากลางอีก
    bx += (dx / d) * 0.4;
    bz += (dz / d) * 0.4;
  }
  return { x: bx, z: bz, ry: Math.atan2(dx, dz) };
}

export function buildPond(scene, fx) {
  buildPier(scene);

  // เงาปลาว่ายใต้ผิวน้ำ: เส้นทางวนแบบลิซซาจู (ไม่ซ้ำรอยเป๊ะ) อยู่ในน้ำลึก
  const shadowMat = new THREE.MeshBasicMaterial({ color: 0x062a3d, transparent: true, opacity: 0.55, depthWrite: false });
  const shadowGeo = new THREE.ShapeGeometry(fishShape());
  shadowGeo.rotateX(-Math.PI / 2);
  const swimmers = Array.from({ length: 6 }, (_, i) => {
    const mesh = new THREE.Mesh(shadowGeo, shadowMat);
    const s = 0.8 + (i % 3) * 0.3;
    mesh.scale.setScalar(s);
    mesh.renderOrder = -1; // วาดก่อนผิวน้ำ → น้ำใสทับ ดูอยู่ใต้น้ำ
    scene.add(mesh);
    return { mesh, phase: i * 1.7, speed: 0.18 + (i % 4) * 0.05, ax: 2.0 + (i % 3) * 0.5, az: 1.3 + (i % 2) * 0.4, y: WATER_Y - 0.08 - (i % 3) * 0.05 };
  });

  // ปลากระโดด: ทุก 6–13 วิ ตัวหนึ่งพุ่งขึ้นจากน้ำเป็นโค้งแล้วตกกลับ + ระลอกน้ำ
  const jumper = buildFishModel('koi');
  jumper.visible = false;
  scene.add(jumper);
  let jump = null;
  let nextJump = 4;

  // สายเบ็ด + ทุ่นของแต่ละคน
  const lines = new Map(); // id → { line, bobber, positions }
  const lineMat = new THREE.LineBasicMaterial({ color: 0xe6edf7, transparent: true, opacity: 0.8 });
  function lineOf(id) {
    if (lines.has(id)) return lines.get(id);
    const positions = new Float32Array(16 * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const line = new THREE.Line(geo, lineMat);
    line.frustumCulled = false;
    const bobber = new THREE.Group();
    const top = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xe43b44 }));
    const bottom = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), lam(0xffffff));
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.12, 6), lam(0xfee761));
    stick.position.y = 0.1;
    bobber.add(top, bottom, stick);
    scene.add(line, bobber);
    const rig = { line, bobber, positions, rippleIn: 0 };
    lines.set(id, rig);
    return rig;
  }

  // วาดสายจากปลายคันถึงทุ่น · state: 'cast' (กำลังลอยไปตก, k 0..1) | 'wait' | 'bite'
  const _tip = new THREE.Vector3();
  function drawLine(id, tip, spot, state, k, t) {
    const rig = lineOf(id);
    _tip.copy(tip);
    let bx = spot.x;
    let bz = spot.z;
    let by = WATER_Y + 0.02 + Math.sin(t * 2.2 + id.length) * 0.015; // ลอยขึ้นลงเบาๆ ตามคลื่น
    if (state === 'cast') { // ทุ่นบินเป็นโค้งจากปลายคันไปตกน้ำ
      bx = _tip.x + (spot.x - _tip.x) * k;
      bz = _tip.z + (spot.z - _tip.z) * k;
      by = _tip.y + (WATER_Y - _tip.y) * k + Math.sin(k * Math.PI) * 0.9;
    } else if (state === 'bite') {
      by = WATER_Y - 0.09 + Math.sin(t * 30) * 0.03; // ทุ่นจมกระตุกๆ = ปลากิน!
    }
    rig.bobber.position.set(bx, by, bz);
    rig.bobber.visible = true;
    rig.line.visible = true;
    // สายหย่อนเป็นโค้งลง (ตึงขึ้นตอนปลากิน)
    const sag = state === 'bite' ? 0.05 : 0.35;
    const p = rig.positions;
    for (let i = 0; i < 16; i += 1) {
      const u = i / 15;
      p[i * 3] = _tip.x + (bx - _tip.x) * u;
      p[i * 3 + 1] = _tip.y + (by + 0.06 - _tip.y) * u - Math.sin(u * Math.PI) * sag;
      p[i * 3 + 2] = _tip.z + (bz - _tip.z) * u;
    }
    rig.line.geometry.attributes.position.needsUpdate = true;
    // ระลอกน้ำรอบทุ่นเป็นระยะ (ถี่+ใหญ่ตอนปลากิน)
    rig.rippleIn -= 1 / 60;
    if (state !== 'cast' && rig.rippleIn <= 0) {
      rig.rippleIn = state === 'bite' ? 0.18 : 1.6;
      fx.ring(bx, WATER_Y + 0.02, bz, { hex: 0xe6f7ff, radius: state === 'bite' ? 0.6 : 0.35, life: 0.6 });
    }
  }
  function hideLine(id) {
    const rig = lines.get(id);
    if (!rig) return;
    rig.line.visible = false;
    rig.bobber.visible = false;
  }
  function removeLine(id) {
    const rig = lines.get(id);
    if (!rig) return;
    scene.remove(rig.line, rig.bobber);
    rig.line.geometry.dispose();
    lines.delete(id);
  }
  function splash(x, z, big = false) {
    fx.ring(x, WATER_Y + 0.02, z, { hex: 0xe6f7ff, radius: big ? 1.1 : 0.7, life: 0.55 });
    fx.spark(x, WATER_Y + 0.05, z, { n: big ? 16 : 10, speed: 3, hex: 0xbfefff, life: 0.35 });
  }

  let clock = 0;
  function update(dt) {
    clock += dt;
    for (const f of swimmers) {
      const t = clock * f.speed + f.phase;
      const x = POND_SHAPE.x + Math.cos(t) * f.ax;
      const z = POND_SHAPE.z + Math.sin(t * 2) * f.az * 0.6 + Math.sin(t * 0.7) * 0.4;
      // หันหัวไปทางที่ว่าย (อนุพันธ์ของเส้นทาง) + ส่ายหางนิดๆ
      const vx = -Math.sin(t) * f.ax;
      const vz = Math.cos(t * 2) * 2 * f.az * 0.6 + Math.cos(t * 0.7) * 0.28;
      f.mesh.position.set(x, f.y, z);
      f.mesh.rotation.y = Math.atan2(-vz, vx) + Math.sin(clock * 7 + f.phase) * 0.12;
    }
    nextJump -= dt;
    if (!jump && nextJump <= 0) {
      const a = Math.random() * Math.PI * 2;
      const r = 0.2 + Math.random() * 0.45;
      const x = POND_SHAPE.x + Math.cos(a) * POND_SHAPE.a * r;
      const z = POND_SHAPE.z + Math.sin(a) * POND_SHAPE.b * r;
      jump = { x, z, dir: Math.random() * Math.PI * 2, t: 0 };
      jumper.visible = true;
      splash(x, z);
    }
    if (jump) {
      jump.t += dt / 0.9;
      const k = Math.min(1, jump.t);
      const reach = 0.9;
      jumper.position.set(jump.x + Math.cos(jump.dir) * reach * k, WATER_Y + Math.sin(k * Math.PI) * 0.85, jump.z + Math.sin(jump.dir) * reach * k);
      jumper.rotation.set(0, -jump.dir, (0.5 - k) * 2.2); // หัวเชิดตอนขึ้น ทิ่มลงตอนตก
      if (k >= 1) {
        splash(jumper.position.x, jumper.position.z);
        jumper.visible = false;
        jump = null;
        nextJump = 6 + Math.random() * 7;
      }
    }
  }

  return { update, drawLine, hideLine, removeLine, splash };
}

// คันเบ็ด (ด้ามอยู่ที่ 0 ยาวขึ้น +y) · คืน group ที่มี userData.tip = จุดปลายคัน (ไว้ผูกสาย)
export function buildRod() {
  const g = new THREE.Group();
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.32, 8), lam(0x3e2731));
  grip.position.y = 0.05;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.022, 1.7, 6), lam(0x8f563b));
  pole.position.y = 0.21 + 0.85;
  const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 12), new THREE.MeshPhongMaterial({ color: 0xc0cbdc, shininess: 60 }));
  reel.rotation.z = Math.PI / 2;
  reel.position.set(0.05, 0.22, 0);
  const tip = new THREE.Object3D();
  tip.position.y = 1.92;
  g.add(grip, pole, reel, tip);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  g.userData.tip = tip;
  return g;
}
