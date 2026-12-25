// แมวส้มใส่หูฟัง: ผู้ช่วยประจำแมพแทนคน (Man 12-24) · ใช้ทั้งบนดาดฟ้าและโรงช่างปีกในลานเดิม
// ตัวปั้นจากสนามระยะ (SDF) แล้วดึงเป็นผิวผืนเดียว หัว คอ ขา จึงต่อกันเนียนไม่เห็นรอยต่อ
import * as THREE from 'three';
import { mergeStatic } from './lounge-batch.js';

const len = Math.hypot;
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const ell = (x, y, z, c, r) => {
  const a = x - c[0], b = y - c[1], d = z - c[2];
  const k0 = len(a / r[0], b / r[1], d / r[2]), k1 = len(a / r[0] ** 2, b / r[1] ** 2, d / r[2] ** 2);
  return k1 < 1e-9 ? -Math.min(...r) : k0 * (k0 - 1) / k1;
};
// แท่งปลายมนที่รัศมีสองปลายไม่เท่ากัน
const cone = (x, y, z, a, b, ra, rb) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2];
  const t = Math.min(1, Math.max(0, (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz)));
  return len(px - dx * t, py - dy * t, pz - dz * t) - (ra + (rb - ra) * t);
};

const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
// surface nets: ข้ามบล็อกที่ไกลผิว จึงใช้ช่องเล็กได้โดยไม่ช้า
function surface(f, min, max, h) {
  const B = 8, n = [0, 1, 2].map((i) => Math.ceil((max[i] - min[i]) / h / B) * B), verts = [], quads = [], ids = new Map();
  const reach = B * h * .87 * 1.35, S = B + 1, val = new Float32Array(S ** 3);
  const key = (i, j, k) => (i * 2048 + j) * 2048 + k;
  for (let bi = 0; bi < n[0]; bi += B) for (let bj = 0; bj < n[1]; bj += B) for (let bk = 0; bk < n[2]; bk += B) {
    if (Math.abs(f(min[0] + (bi + B / 2) * h, min[1] + (bj + B / 2) * h, min[2] + (bk + B / 2) * h)) > reach) continue;
    for (let i = 0, q = 0; i < S; i++) for (let j = 0; j < S; j++) for (let k = 0; k < S; k++, q++) val[q] = f(min[0] + (bi + i) * h, min[1] + (bj + j) * h, min[2] + (bk + k) * h);
    for (let i = 0; i < B; i++) for (let j = 0; j < B; j++) for (let k = 0; k < B; k++) {
      const c = [], q = (i * S + j) * S + k;
      let mask = 0;
      for (let v = 0; v < 8; v++) { c[v] = val[q + (v & 1) * S * S + (v >> 1 & 1) * S + (v >> 2)]; if (c[v] < 0) mask |= 1 << v; }
      if (!mask || mask === 255) continue;
      let x = 0, y = 0, z = 0, m = 0;
      for (const [a, b] of EDGES) {
        if ((c[a] < 0) === (c[b] < 0)) continue;
        const t = c[a] / (c[a] - c[b]);
        x += (a & 1) + ((b & 1) - (a & 1)) * t; y += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; m++;
      }
      const I = bi + i, J = bj + j, K = bk + k;
      ids.set(key(I, J, K), verts.length / 3);
      verts.push(min[0] + (I + x / m) * h, min[1] + (J + y / m) * h, min[2] + (K + z / m) * h);
      const s0 = c[0] < 0;
      if (s0 !== c[1] < 0) quads.push([s0, key(I, J, K), key(I, J - 1, K), key(I, J - 1, K - 1), key(I, J, K - 1)]);
      if (s0 !== c[2] < 0) quads.push([s0, key(I, J, K), key(I, J, K - 1), key(I - 1, J, K - 1), key(I - 1, J, K)]);
      if (s0 !== c[4] < 0) quads.push([s0, key(I, J, K), key(I - 1, J, K), key(I - 1, J - 1, K), key(I, J - 1, K)]);
    }
  }
  const index = [];
  for (const [flip, ...q] of quads) {
    const [a, b, c, d] = q.map((k) => ids.get(k));
    if (a === undefined || b === undefined || c === undefined || d === undefined) continue;
    if (flip) index.push(a, b, c, a, c, d); else index.push(a, c, b, a, d, c);
  }
  const normal = new Float32Array(verts.length), e = h * .6;
  for (let i = 0; i < verts.length; i += 3) {
    const [x, y, z] = [verts[i], verts[i + 1], verts[i + 2]];
    const a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e), l = len(a, b, c) || 1;
    normal[i] = a / l; normal[i + 1] = b / l; normal[i + 2] = c / l;
  }
  return { position: new Float32Array(verts), normal, index };
}

// ปั้นครึ่งขวาแล้วสะท้อนซ้าย
function body(sx, y, z) {
  const x = Math.abs(sx);
  let d = ell(x, y, z, [0, 0.2, -0.03], [0.145, 0.2, 0.155]);
  d = smin(d, ell(x, y, z, [0.075, 0.1, -0.03], [0.085, 0.1, 0.13]), 0.05);
  d = smin(d, cone(x, y, z, [0.055, 0.2, 0.08], [0.055, 0.03, 0.115], 0.045, 0.036), 0.04);
  d = smin(d, ell(x, y, z, [0, 0.47, 0.03], [0.158, 0.13, 0.13]), 0.05);
  d = smin(d, cone(x, y, z, [0.092, 0.55, 0.02], [0.128, 0.655, 0.01], 0.052, 0.01), 0.025);
  d = smin(d, ell(x, y, z, [0.026, 0.435, 0.145], [0.038, 0.028, 0.026]), 0.025);
  return -smin(-d, y, 0.01); // ตัดก้นให้แบนนั่งติดพื้น
}

const paint = (color, more = {}) => Object.assign(new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...more }), { userData: { tint: true } });
function furMaterial() {
  const m = paint(0xe3a15c);
  // ลายขนคิดจากตำแหน่งบนตัว ไม่ต้องคลี่ UV
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vB;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvB = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vB;').replace('#include <color_fragment>', `#include <color_fragment>
      vec3 q = vB; float x = abs(q.x);
      float stripe = smoothstep(.35, .75, sin(q.y * 62. + x * 16.)) * smoothstep(.05, -.04, q.z);
      stripe = max(stripe, smoothstep(.4, .8, sin(x * 95. + 1.57)) * step(.53, q.y) * step(x, .075));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.52, .23, .08), stripe * .75);
      float white = max(smoothstep(.075, .06, length((q.xy - vec2(0., .425)) / vec2(1., .8))) * step(.08, q.z), smoothstep(.09, .07, length((vec2(x, q.y) - vec2(0., .24)) / vec2(1., 1.5))) * step(.04, q.z));
      white = max(white, step(q.y, .05) * step(.03, q.z));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.95, .90, .82), white);`);
  };
  return m;
}

let sculpted = null; // ปั้นครั้งเดียว ใช้ร่วมกันทุกแมพ
function bodyGeometry() {
  if (sculpted) return sculpted;
  const { position, normal, index } = surface(body, [-0.24, -0.02, -0.24], [0.24, 0.7, 0.22], 0.0095);
  sculpted = new THREE.BufferGeometry();
  sculpted.setAttribute('position', new THREE.BufferAttribute(position, 3));
  sculpted.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  sculpted.setIndex(index);
  return sculpted;
}

// สูงราว 0.66 หน่วยก่อนคูณ size · หันหน้าไปทาง +z
export function buildCat(size = 1.25) {
  const root = new THREE.Group(), fur = furMaterial(), dark = paint(0x2b2a30, { roughness: 0.4 });
  const add = (geo, material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    root.add(mesh);
    return mesh;
  };
  add(bodyGeometry(), fur);
  const eye = paint(0x17120f, { roughness: 0.2 }), shine = new THREE.MeshBasicMaterial({ color: 0xffffff }), lids = [];
  for (const s of [1, -1]) {
    lids.push(add(new THREE.SphereGeometry(0.021, 20, 14).scale(1, 1.25, 0.5), eye, s * 0.062, 0.485, 0.146));
    lids.push(add(new THREE.SphereGeometry(0.006, 10, 8), shine, s * 0.062 - 0.005, 0.494, 0.156));
    add(new THREE.CylinderGeometry(0.048, 0.048, 0.038, 24).rotateZ(Math.PI / 2), dark, s * 0.166, 0.47, 0.015);
  }
  add(new THREE.SphereGeometry(0.012, 12, 8).scale(1.2, 0.8, 0.7), paint(0xc9605a), 0, 0.452, 0.172);
  add(new THREE.TorusGeometry(0.098, 0.016, 10, 32).rotateX(Math.PI / 2 + 0.1), paint(0xb23a2c), 0, 0.355, 0.012);
  add(new THREE.SphereGeometry(0.024, 16, 12), paint(0xe0b04c, { metalness: 0.5, roughness: 0.35 }), 0, 0.335, 0.12);
  add(new THREE.TorusGeometry(0.168, 0.011, 10, 40, Math.PI), dark, 0, 0.475, 0.012);
  const curve = new THREE.CatmullRomCurve3([[0.05, 0.06, -0.16], [0.2, 0.06, -0.22], [0.3, 0.16, -0.16], [0.27, 0.3, -0.14], [0.33, 0.37, -0.12]].map((p) => new THREE.Vector3(...p)));
  const tail = add(new THREE.TubeGeometry(curve, 32, 0.03, 12), fur);
  add(new THREE.SphereGeometry(0.03, 12, 10), fur).position.copy(curve.getPoint(1)).sub(tail.position);
  tail.add(root.children.at(-1)); // ปลายหางมน ติดไปกับหาง
  root.scale.setScalar(size);
  for (const o of [root, tail, ...lids]) o.userData.live = true;
  mergeStatic(root);

  let time = 0, happy = 0;
  return {
    root,
    greet: () => { happy = 1; }, // มีคนเดินมาหา: ยืดตัวรับแล้วหางแกว่งเร็วขึ้น
    update(dt) {
      time = (time + dt) % 3600;
      happy = Math.max(0, happy - dt * 0.7);
      tail.rotation.z = Math.sin(time * (1.6 + (happy > 0 ? 5 : 0))) * 0.1;
      root.scale.y = size * (1 + Math.sin(time * 2.2) * 0.008 + Math.sin(happy * Math.PI) * 0.07);
      const blink = time % 4.3 < 0.13 ? 0.12 : 1;
      for (const lid of lids) lid.scale.y = blink;
    },
  };
}
