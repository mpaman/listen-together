// มุมนั่งฟังเพลงสบายๆ ของลาน (Man 11-30: "ธีมฟังเพลงสบายๆ อยู่ได้ทั้งวัน" แต่ไม่รก)
// ของรวมเป็นจุดๆ ไม่โรยทั่วแมพ: มุมกองไฟ (ตะวันตก) · ใต้ต้นซากุระ (ตะวันออก) · ลานแผ่นเสียงกลางทางแยก · โคมริมทาง/ลอยน้ำ
// ตำแหน่ง/ที่นั่งอยู่ใน lounge-terrain.js (CAMP, GROVE, PLAZA, CHILL_SEATS) เพราะ server/เทสต้องใช้ตรงกัน
// โคมทุกดวงใช้วัสดุเดียวกัน (bulb) → lounge-sky.js ปรับให้สว่างตามเวลาจริงพร้อมเสาไฟเวที
import * as THREE from 'three';
import { withSurface } from './lounge-surface.js';
import { CAMP, GROVE, HAMMOCK, hash2, LOGS, PLAZA, POND_SHAPE } from './lounge-terrain.js';

const lam = (color, surface) => {
  const m = new THREE.MeshLambertMaterial({ color });
  return surface ? withSurface(m, surface) : m;
};
function put(parent, geo, mat, x, y, z, { shadow = true } = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

// ---------- กองไฟ ----------
const FLAME_FRAG = `
uniform float uT;
varying vec2 vUv;
float h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main() {
  vec2 p = vec2((vUv.x - 0.5) * 2.0, vUv.y);
  float turb = n(vec2(p.x * 2.5, p.y * 3.0 - uT * 2.2)) * 0.6 + n(vec2(p.x * 6.0, p.y * 6.0 - uT * 3.6)) * 0.4;
  float width = (1.0 - p.y) * (0.55 + 0.25 * sin(p.y * 5.0 - uT * 3.0)) * smoothstep(-0.05, 0.18, p.y);
  float body = 1.0 - smoothstep(width * 0.35, width + 0.12, abs(p.x + (turb - 0.5) * 0.5 * p.y));
  float a = body * smoothstep(1.0, 0.45, p.y + (turb - 0.5) * 0.7);
  vec3 col = mix(vec3(0.95, 0.22, 0.04), vec3(1.0, 0.82, 0.35), smoothstep(0.25, 0.95, a * (1.15 - p.y)));
  gl_FragColor = vec4(col, a);
  #include <colorspace_fragment>
}`;
function buildCamp(scene, { blocks, instanced }) {
  const { x, z } = CAMP;
  const stones = [];
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    const s = 0.36 + hash2(i, 5) * 0.12;
    stones.push({ x: x + Math.cos(a) * 0.78, y: 0.06, z: z + Math.sin(a) * 0.78, sx: s, sy: s * 0.75, sz: s, rx: i, ry: i * 2.1, color: [0x8b9bb4, 0x7a8aa6, 0x6b7894][i % 3] });
  }
  instanced(scene, new THREE.DodecahedronGeometry(0.5, 0), stones, { flat: true, surface: 'stone' });
  const bark = lam(0x5e3a30, 'bark');
  for (let i = 0; i < 4; i += 1) {
    const log = put(scene, new THREE.CylinderGeometry(0.075, 0.09, 1.0, 8), bark, x, 0.2, z);
    log.rotation.set(0, (i / 4) * Math.PI * 2, 1.05, 'YXZ');
  }
  const uniforms = { uT: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: FLAME_FRAG,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  });
  const geo = new THREE.PlaneGeometry(1.15, 1.5).translate(0, 0.75, 0);
  for (let i = 0; i < 3; i += 1) {
    const f = put(scene, geo, mat, x, 0.12, z, { shadow: false });
    f.receiveShadow = false;
    f.rotation.y = (i / 3) * Math.PI;
  }
  const light = new THREE.PointLight(0xff9a4a, 9, 11, 1.6);
  light.position.set(x, 1.1, z);
  scene.add(light);
  blocks.push({ box: false, x, z, r: 0.85 });

  // ม้านั่งท่อนซุง: ซุงนอนผ่าหน้าบนแบน + ขารองสองข้าง
  const cut = lam(0xc99b6b, 'wood');
  for (const l of LOGS) {
    const g = new THREE.Group();
    g.position.set(l.x, 0, l.z);
    g.rotation.y = l.ry;
    const log = put(g, new THREE.CylinderGeometry(0.25, 0.25, 2.3, 14).rotateZ(Math.PI / 2), bark, 0, 0.24, 0);
    log.scale.y = 0.9;
    put(g, new THREE.BoxGeometry(2.24, 0.05, 0.36), cut, 0, 0.44, 0);
    for (const s of [-1, 1]) put(g, new THREE.CylinderGeometry(0.2, 0.2, 0.02, 14).rotateZ(Math.PI / 2), cut, s * 1.155, 0.24, 0);
    scene.add(g);
    for (const s of [-0.8, 0, 0.8]) blocks.push({ box: false, x: l.x + Math.cos(l.ry) * s, z: l.z - Math.sin(l.ry) * s, r: 0.2 });
  }
  return { uniforms, light };
}

// สายไฟราวรอบมุมกองไฟ: เสาไม้ + หลอดห้อยโค้งระหว่างเสา
function buildStringLights(scene, { blocks, instanced, bulb }) {
  const poles = [];
  const bulbs = [];
  const n = 7;
  // เว้นด้านตะวันออก (ทางเข้า) ไว้โล่ง
  for (let i = 0; i < n; i += 1) {
    const a = 0.75 + (i / (n - 1)) * (Math.PI * 2 - 1.5);
    poles.push({ x: CAMP.x + Math.cos(a) * CAMP.r, y: 1.25, z: CAMP.z + Math.sin(a) * CAMP.r, sy: 2.5, color: 0x8f563b });
  }
  instanced(scene, new THREE.CylinderGeometry(0.05, 0.07, 1, 8), poles, { surface: 'wood' });
  for (const p of poles) blocks.push({ box: false, x: p.x, z: p.z, r: 0.1 });
  const wire = lam(0x181425);
  for (let i = 0; i + 1 < n; i += 1) {
    const [p, q] = [poles[i], poles[i + 1]];
    const pts = [];
    for (let k = 0; k <= 10; k += 1) {
      const t = k / 10;
      const v = new THREE.Vector3(p.x + (q.x - p.x) * t, 2.45 - Math.sin(t * Math.PI) * 0.45, p.z + (q.z - p.z) * t);
      pts.push(v);
      if (k > 0 && k < 10 && k % 2) bulbs.push(v);
    }
    put(scene, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.011, 4), wire, 0, 0, 0, { shadow: false });
  }
  const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.075, 10, 8), bulb, bulbs.length);
  const m = new THREE.Matrix4();
  bulbs.forEach((v, i) => mesh.setMatrixAt(i, m.makeTranslation(v.x, v.y - 0.08, v.z)));
  scene.add(mesh);
}

// ---------- ต้นซากุระ + ผ้าปู + เครื่องเล่นแผ่นเสียง + เปล ----------
const PINK = [0xf4a6c6, 0xf7bfd6, 0xe88bb3, 0xf9d3e2];
function buildGrove(scene, { blocks, instanced, bulb }) {
  const { x, z } = GROVE.tree;
  // ลำต้นโค้งนิดๆ แล้วแตกกิ่งใหญ่ 4 กิ่ง
  const bark = lam(0x6b4a3f, 'bark');
  const limb = (pts, r0) => {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
    const geo = new THREE.TubeGeometry(curve, 14, r0, 9);
    // ปลายเรียว: ดึงจุดเข้าหาแกนตามระยะ
    const pos = geo.attributes.position;
    const v = new THREE.Vector3();
    const rings = 15;
    for (let i = 0; i < pos.count; i += 1) {
      const t = Math.floor(i / 10) / (rings - 1);
      const c = curve.getPointAt(Math.min(1, t));
      v.fromBufferAttribute(pos, i).sub(c).multiplyScalar(1 - t * 0.6).add(c);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();
    put(scene, geo, bark, x, 0, z);
  };
  limb([[0, -0.1, 0], [0.12, 1, 0.05], [0, 2.1, 0.1], [0.1, 3.1, 0]], 0.46);
  limb([[0.02, 1.7, 0.08], [0.8, 2.5, 0.5], [1.7, 3.2, 0.7]], 0.22);
  limb([[0, 1.9, 0.08], [-0.8, 2.7, 0.4], [-1.6, 3.3, 0.3]], 0.22);
  limb([[0.02, 2.1, 0.1], [0.2, 2.9, -0.8], [0.2, 3.4, -1.6]], 0.2);
  limb([[0, 2.0, 0.1], [-0.1, 2.7, 0.9], [-0.2, 3.3, 1.6]], 0.2);
  const blobs = [];
  for (let i = 0; i < 26; i += 1) {
    const a = i * 2.39996;
    const k = Math.sqrt((i + 0.5) / 26);
    const d = k * 2.7;
    const s = 1.15 - k * 0.35 + hash2(i, 9) * 0.25;
    blobs.push({ x: x + Math.cos(a) * d, y: 4.2 - k * k * 0.95 + (hash2(i, 3) - 0.5) * 0.5, z: z + Math.sin(a) * d, sx: s, sy: s * 0.72, sz: s, ry: i, color: PINK[i % PINK.length] });
  }
  instanced(scene, new THREE.IcosahedronGeometry(1, 2), blobs, { surface: 'leaf' });
  blocks.push({ box: false, x, z, r: 0.5 });

  // โคมกระดาษห้อยใต้กิ่ง
  const paper = new THREE.SphereGeometry(0.17, 14, 10);
  for (const [dx, dy, dz] of [[1.5, 2.35, 0.75], [-1.45, 2.45, 0.4], [-0.2, 2.4, 1.5]]) {
    const lantern = put(scene, paper, bulb, x + dx, dy, z + dz, { shadow: false });
    lantern.scale.y = 1.15;
    put(scene, new THREE.CylinderGeometry(0.008, 0.008, 0.7, 4), lam(0x3a2d2a), x + dx, dy + 0.52, z + dz, { shadow: false });
  }

  // ผ้าปูลายตาราง + หมอนรองนั่ง 4 ใบ
  const { rug } = GROVE;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 256;
  const g = cv.getContext('2d');
  g.fillStyle = '#f3e3cf';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 8; i += 1) {
    g.fillStyle = 'rgba(190, 74, 92, 0.42)';
    g.fillRect(i * 32, 0, 16, 256);
    g.fillRect(0, i * 32, 256, 16);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const cloth = put(scene, new THREE.CircleGeometry(rug.r, 40).rotateX(-Math.PI / 2), withSurface(new THREE.MeshLambertMaterial({ map: tex }), 'fabric'), rug.x, 0.02, rug.z, { shadow: false });
  cloth.rotation.y = 0.4;
  GROVE.cushions.forEach((c, i) => {
    const pad = put(scene, new THREE.SphereGeometry(0.36, 18, 12), lam([0x7a9ec4, 0xe0a96d, 0x8fb889, 0xc88aa6][i], 'fabric'), c.x, 0.12, c.z);
    pad.scale.y = 0.38;
  });

  // เครื่องเล่นแผ่นเสียงปากแตร บนลังไม้
  const box = new THREE.Group();
  box.position.set(rug.x, 0.02, rug.z);
  box.rotation.y = 0.5;
  put(box, new THREE.BoxGeometry(0.62, 0.3, 0.62), lam(0x8f563b, 'wood'), 0, 0.15, 0);
  put(box, new THREE.BoxGeometry(0.5, 0.14, 0.5), lam(0x5e3a30, 'wood'), 0, 0.37, 0);
  const disc = put(box, new THREE.CylinderGeometry(0.2, 0.2, 0.015, 28), new THREE.MeshPhongMaterial({ color: 0x181425, shininess: 70, specular: 0x555566 }), 0, 0.452, 0.02);
  put(disc, new THREE.CylinderGeometry(0.065, 0.065, 0.018, 16), lam(0xe4604e), 0, 0.002, 0, { shadow: false });
  put(disc, new THREE.BoxGeometry(0.02, 0.02, 0.1), lam(0xf3e3cf), 0, 0.003, 0.03, { shadow: false }); // ขีดบนป้าย ให้เห็นว่าหมุน
  const brass = new THREE.MeshPhongMaterial({ color: 0xd9a441, shininess: 60, specular: 0x8a6a2a, side: THREE.DoubleSide });
  const horn = new THREE.LatheGeometry([[0.03, 0], [0.035, 0.18], [0.06, 0.32], [0.13, 0.45], [0.25, 0.54], [0.3, 0.56]].map(([r, y]) => new THREE.Vector2(r, y)), 24);
  const bell = put(box, horn, brass, 0, 0.52, -0.2);
  bell.rotation.x = 0.85;
  const arm = put(box, new THREE.CylinderGeometry(0.014, 0.014, 0.3, 6).rotateZ(Math.PI / 2), brass, 0.15, 0.5, -0.1, { shadow: false });
  arm.rotation.y = 0.9;
  scene.add(box);
  blocks.push({ box: false, x: rug.x, z: rug.z, r: 0.38, y0: 0, y1: 0.9 });

  // เปลผ้าแขวนระหว่างต้นซากุระกับเสา
  const post = HAMMOCK.post;
  put(scene, new THREE.CylinderGeometry(0.08, 0.1, 1.9, 10), lam(0x8f563b, 'wood'), post.x, 0.95, post.z);
  blocks.push({ box: false, x: post.x, z: post.z, r: 0.12 });
  const from = new THREE.Vector3(x, 1.5, z);
  const to = new THREE.Vector3(post.x, 1.5, post.z);
  const along = to.clone().sub(from);
  const len = along.length();
  const geo = new THREE.PlaneGeometry(len * 0.66, 1.05, 18, 6).rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const u = p.getX(i) / (len * 0.33);
    const v = p.getZ(i) / 0.525;
    p.setZ(i, p.getZ(i) * (1 - 0.45 * u * u));
    p.setY(i, -0.95 * (1 - u * u) - 0.1 + v * v * 0.2);
  }
  geo.computeVertexNormals();
  const swing = new THREE.Group();
  swing.position.copy(from).add(to).multiplyScalar(0.5);
  swing.rotation.y = -Math.atan2(along.z, along.x);
  const fabric = lam(0xd98f5c, 'fabric');
  fabric.side = THREE.DoubleSide;
  put(swing, geo, fabric, 0, 0, 0);
  const rope = lam(0xead4aa);
  for (const s of [-1, 1]) {
    const r = put(swing, new THREE.CylinderGeometry(0.014, 0.014, len * 0.17, 5).rotateZ(Math.PI / 2), rope, s * len * 0.415, -0.05, 0, { shadow: false });
    r.rotation.z = s * 0.06;
  }
  scene.add(swing);
  return { disc };
}

// กลีบซากุระร่วงใต้ต้น (ช้าๆ ไม่กี่กลีบ)
function buildPetals(scene) {
  const n = 34;
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  const points = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xf9c9dc, size: 0.085, sizeAttenuation: true, transparent: true, opacity: 0.9 }));
  points.frustumCulled = false;
  scene.add(points);
  const { x, z } = GROVE.tree;
  return (t) => {
    for (let i = 0; i < n; i += 1) {
      const life = (t * (0.05 + hash2(i, 1) * 0.04) + hash2(i, 2)) % 1;
      const a = hash2(i, 3) * 6.28;
      const d = Math.sqrt(hash2(i, 4)) * 3.2;
      pos[i * 3] = x + Math.cos(a) * d + Math.sin(t * 0.8 + i) * 0.35 + life * 0.8;
      pos[i * 3 + 1] = 3.7 * (1 - life) + 0.03;
      pos[i * 3 + 2] = z + Math.sin(a) * d + Math.cos(t * 0.6 + i * 2) * 0.3;
    }
    geo.attributes.position.needsUpdate = true;
  };
}

// โน้ตเพลงลอยจากปากแตร ตอนเพลงเล่น
function buildNotes(scene) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  g.fillStyle = '#fff4d6';
  g.beginPath();
  g.ellipse(22, 48, 12, 9, -0.4, 0, 7);
  g.fill();
  g.fillRect(30, 10, 5, 38);
  g.beginPath();
  g.moveTo(34, 10);
  g.quadraticCurveTo(54, 16, 48, 36);
  g.quadraticCurveTo(47, 24, 34, 22);
  g.fill();
  const mat = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false });
  const list = Array.from({ length: 4 }, (_, i) => {
    const s = new THREE.Sprite(mat.clone());
    s.visible = false;
    scene.add(s);
    return { s, i };
  });
  return (t, music) => {
    for (const { s, i } of list) {
      s.visible = music;
      if (!music) continue;
      const k = (t * 0.22 + i / 4) % 1;
      s.position.set(GROVE.rug.x + Math.sin(t * 1.2 + i * 2) * 0.3, 1 + k * 1.7, GROVE.rug.z + Math.cos(t + i) * 0.25);
      s.scale.setScalar(0.26);
      s.material.opacity = Math.sin(k * Math.PI) * 0.85;
    }
  };
}

// ---------- ลานแผ่นเสียง ----------
// แผ่นเสียงยักษ์ฝังพื้นตรงทางแยก หมุนช้าๆ ตอนเพลงเล่น · แบนราบ เดินทับได้
function buildPlaza(scene, { instanced }) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 1024;
  const g = cv.getContext('2d');
  const C = 512;
  g.fillStyle = '#2a2638';
  g.beginPath();
  g.arc(C, C, 510, 0, 7);
  g.fill();
  for (let r = 200; r < 500; r += 7) {
    g.strokeStyle = `rgba(255, 255, 255, ${0.05 + 0.07 * hash2(r, 1)})`;
    g.lineWidth = 2 + hash2(r, 2) * 2;
    g.beginPath();
    g.arc(C, C, r, 0, 7);
    g.stroke();
  }
  // เงาวาวสองแฉกแบบแผ่นไวนิล
  for (const a of [0.6, 0.6 + Math.PI]) {
    const grad = g.createConicGradient(a - 0.5, C, C);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.08, 'rgba(255,255,255,0.13)');
    grad.addColorStop(0.16, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.beginPath();
    g.arc(C, C, 500, 0, 7);
    g.fill();
  }
  g.fillStyle = '#e07a5f';
  g.beginPath();
  g.arc(C, C, 180, 0, 7);
  g.fill();
  g.strokeStyle = '#f4e3c8';
  g.lineWidth = 6;
  g.beginPath();
  g.arc(C, C, 160, 0, 7);
  g.stroke();
  g.fillStyle = '#f4e3c8';
  g.font = 'bold 46px "Noto Sans Thai", sans-serif';
  g.textAlign = 'center';
  g.fillText('LISTEN TOGETHER', C, C - 64, 280);
  g.font = '40px "Noto Sans Thai", sans-serif';
  g.fillText('with chok', C, C + 98);
  g.beginPath();
  g.arc(C, C, 16, 0, 7);
  g.fill();
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const disc = put(scene, new THREE.CircleGeometry(PLAZA.r, 64).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: tex, transparent: true }), PLAZA.x, 0.022, PLAZA.z, { shadow: false });
  const rim = [];
  for (let i = 0; i < 40; i += 1) {
    const a = (i / 40) * Math.PI * 2;
    rim.push({ x: PLAZA.x + Math.cos(a) * (PLAZA.r + 0.14), y: 0.02, z: PLAZA.z + Math.sin(a) * (PLAZA.r + 0.14), ry: -a, color: [0xd4c8ae, 0xc2b59b, 0xb8ab90][i % 3] });
  }
  instanced(scene, new THREE.BoxGeometry(0.26, 0.07, (PLAZA.r * 2 * Math.PI) / 40 * 0.96), rim, { surface: 'stone', shadow: false });
  return disc;
}

// ---------- โคมริมทาง + โคมลอยน้ำ ----------
const PATH_LAMPS = [
  [-1.9, 5.9], [1.9, 5.9], [-1.9, 13.4], [-1.9, 19], [1.9, 20], [-8, 7.4], [-15, 10.6], [-23, 7.4], [9, 7.3], [23.5, 10.6], [-11, -5.7], [11, -5.7],
];
function buildPathLamps(scene, { blocks, instanced, bulb }) {
  instanced(scene, new THREE.CylinderGeometry(0.06, 0.09, 0.75, 8), PATH_LAMPS.map(([x, z]) => ({ x, y: 0.375, z, color: 0x5e3a30 })), { surface: 'wood' });
  instanced(scene, new THREE.ConeGeometry(0.23, 0.14, 8), PATH_LAMPS.map(([x, z]) => ({ x, y: 1.03, z, color: 0x3a2d2a })));
  const glass = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.13, 0.11, 0.2, 10), bulb, PATH_LAMPS.length);
  const m = new THREE.Matrix4();
  PATH_LAMPS.forEach(([x, z], i) => {
    glass.setMatrixAt(i, m.makeTranslation(x, 0.86, z));
    blocks.push({ box: false, x, z, r: 0.12 });
  });
  scene.add(glass);
}
function buildWaterLanterns(scene, { bulb }) {
  const spots = [[1.6, -1.2], [2.3, 0.6], [0.4, 1.7], [1.2, 1.4], [-0.4, -1.7]].map(([dx, dz]) => [POND_SHAPE.x + dx, POND_SHAPE.z + dz]);
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.2, 0.24, 0.2), bulb, spots.length);
  const base = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.2, 0.17, 0.05, 10), lam(0x8f563b), spots.length);
  scene.add(mesh, base);
  const m = new THREE.Matrix4();
  return (t) => {
    spots.forEach(([x, z], i) => {
      const y = -0.2 + Math.sin(t * 1.3 + i * 1.7) * 0.02;
      const px = x + Math.sin(t * 0.17 + i) * 0.18;
      const pz = z + Math.cos(t * 0.13 + i * 2) * 0.18;
      base.setMatrixAt(i, m.makeTranslation(px, y, pz));
      mesh.setMatrixAt(i, m.makeTranslation(px, y + 0.14, pz));
    });
    mesh.instanceMatrix.needsUpdate = base.instanceMatrix.needsUpdate = true;
  };
}

// คืน { lamps (ให้ lounge-sky.js ปรับความสว่าง), update(dt, music, calm) }
export function buildChill(scene, { blocks, instanced }) {
  const bulb = new THREE.MeshBasicMaterial({ color: 0xfee761 });
  const env = { blocks, instanced, bulb };
  const fire = buildCamp(scene, env);
  buildStringLights(scene, env);
  const { disc: record } = buildGrove(scene, env);
  const petals = buildPetals(scene);
  const notes = buildNotes(scene);
  const plaza = buildPlaza(scene, env);
  buildPathLamps(scene, env);
  const float = buildWaterLanterns(scene, env);
  let t = 0;
  function update(dt, music, calm) {
    // เครื่องที่ตั้ง "ลดการเคลื่อนไหว" (Windows ปิด animation effects ก็นับ): ช้าลงแทนหยุด เพราะไฟที่แข็งค้างดูเหมือนเสีย
    // แสงไฟไม่กะพริบ · หลักเดียวกับไฟฟลอร์ใน animateMusic
    t += dt * (calm ? 0.45 : 1);
    fire.uniforms.uT.value = t;
    fire.light.intensity = calm ? 9 : 9 + Math.sin(t * 9) * 0.7 + Math.sin(t * 5.3) * 0.9;
    petals(t);
    notes(t, music);
    float(t);
    if (music) {
      record.rotation.y -= dt * (calm ? 0.8 : 2.4);
      plaza.rotation.y -= dt * (calm ? 0.1 : 0.25);
    }
  }
  return { lamps: [{ light: null, bulb }], update, setLight: (on) => { fire.light.visible = on; } };
}
