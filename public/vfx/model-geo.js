// ปั้นโมเดลของท่าใหม่ด้วยรูปทรงพื้นฐานทั้งหมด ไม่ต้องโหลดไฟล์เพิ่ม · ทุกจุดมีค่า glow บอกว่าชิ้นนี้เรืองไหม (ตา เขา ลายทอง)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { chunk, standing } from './rock-geo.js';

const M = (p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) => new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...(Array.isArray(s) ? s : [s, s, s])));
export function part(geo, { p, r, s, glow = 0 } = {}) {
  const g = (geo.index ? geo.toNonIndexed() : geo).applyMatrix4(M(p, r, s));
  for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(n)) g.deleteAttribute(n);
  return g.setAttribute('glow', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(glow), 1));
}
const join = (...parts) => mergeGeometries(parts.flat(Infinity));
// ขยับจุดให้ขรุขระ · จุดที่อยู่ตำแหน่งเดียวกันต้องขยับเท่ากัน ไม่งั้นผิวแตกเป็นรู
function jag(g, k) {
  const a = g.attributes.position;
  const h = (x, y, z, n) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + n * 53.3) * 43758.5; return s - Math.floor(s) - 0.5; };
  for (let i = 0; i < a.count; i += 1) {
    const [x, y, z] = [a.getX(i), a.getY(i), a.getZ(i)].map((v) => Math.round(v * 500) / 500);
    a.setXYZ(i, x + h(x, y, z, 1) * k, y + h(x, y, z, 2) * k, z + h(x, y, z, 3) * k);
  }
  g.computeVertexNormals();
  return g;
}
const cyl = (a, b, h, n = 7) => new THREE.CylinderGeometry(a, b, h, n, 1);
const FWD = Math.PI / 2; // ทรงกระบอกตั้ง → นอนหันไป +z

// ---------- หัวมังกร (หันไป +z) ----------
export function dragonHead() {
  const two = (fn) => [-1, 1].flatMap(fn);
  const skull = [
    part(new THREE.SphereGeometry(0.36, 14, 10), { s: [0.95, 0.78, 1.25], p: [0, 0.02, -0.05] }),
    part(cyl(0.15, 0.31, 0.78, 10), { r: [FWD, 0, 0], s: [1, 1, 0.62], p: [0, -0.02, 0.5] }),
    part(new THREE.SphereGeometry(0.17, 10, 8), { s: [1.05, 0.72, 0.9], p: [0, 0.03, 0.87] }),
    ...two((d) => [
      part(new THREE.SphereGeometry(0.055, 8, 6), { p: [d * 0.1, 0.13, 0.92] }),
      part(new THREE.ConeGeometry(0.1, 0.42, 6), { p: [d * 0.24, 0.2, 0.2], r: [-1.25, 0, d * -0.35], s: [1, 1, 0.6] }), // สันคิ้ว
      part(new THREE.SphereGeometry(0.075, 10, 8), { p: [d * 0.265, 0.09, 0.27], glow: 1 }),
      ...Array.from({ length: 5 }, (_, i) => part(new THREE.ConeGeometry(0.028, 0.15 - i * 0.012, 5), { p: [d * (0.17 + i * 0.016), -0.17, 0.86 - i * 0.12], r: [Math.PI, 0, 0], glow: 0.9 })),
    ]),
  ];
  // เขากับแผงคอ เรืองตามสีท่า
  const curve = (keys, w) => new THREE.CatmullRomCurve3(keys.map((p) => new THREE.Vector3(...p))).getPoints(12).map((p) => p.toArray()).map((b, i, pts) => {
    if (!i) return [];
    i -= 1;
    const [from, to] = [new THREE.Vector3(...pts[i]), new THREE.Vector3(...b)];
    const g = cyl(w * (1 - (i + 1) / (pts.length - 1)) + 0.004, w * (1 - i / (pts.length - 1)) + 0.004, from.distanceTo(to), 6);
    return part(g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize())), { p: from.lerp(to, 0.5).toArray(), glow: 0.5 });
  }).flat();
  const horns = two((d) => [
    ...curve([[d * 0.16, 0.24, -0.1], [d * 0.27, 0.5, -0.38], [d * 0.34, 0.6, -0.76], [d * 0.3, 0.82, -1.12]], 0.085),
    ...curve([[d * 0.27, 0.5, -0.38], [d * 0.46, 0.68, -0.48], [d * 0.5, 0.92, -0.6]], 0.05),
    ...curve([[d * 0.14, 0, 0.88], [d * 0.5, 0.05, 0.86], [d * 0.78, -0.12, 0.45], [d * 0.92, 0.06, -0.1], [d * 1.12, -0.04, -0.62]], 0.026),
    ...Array.from({ length: 6 }, (_, i) => part(new THREE.ConeGeometry(0.085, 0.72 - Math.abs(i - 2) * 0.09, 4), { p: [d * (0.3 + 0.06 * Math.sin(i)), 0.26 - i * 0.13, -0.5], r: [-FWD - 0.45 + i * 0.16, 0, d * (-0.35 - i * 0.05)], s: [1, 1, 0.4], glow: 0.5 })),
  ]);
  const jaw = join(
    part(cyl(0.1, 0.24, 0.72, 9), { r: [FWD, 0, 0], s: [1, 1, 0.4], p: [0, 0, 0.36] }),
    ...two((d) => Array.from({ length: 4 }, (_, i) => part(new THREE.ConeGeometry(0.024, 0.12, 5), { p: [d * (0.1 + i * 0.02), 0.09, 0.64 - i * 0.12], glow: 0.9 }))),
    part(new THREE.ConeGeometry(0.06, 0.34, 5), { p: [0, -0.12, 0.5], r: [2.5, 0, 0], glow: 0.5 }),
  );
  return { head: join(skull, horns), jaw };
}
// ขามังกรหนึ่งข้าง: ต้นขา แข้ง และกรงเล็บสี่นิ้วกางไปข้างหน้า (โคนอยู่ที่ 0 ห้อยลง)
export function dragonLeg() {
  return join(
    part(new THREE.SphereGeometry(0.2, 9, 7), { s: [0.75, 1.25, 1], p: [0, -0.14, 0] }),
    part(cyl(0.06, 0.13, 0.5, 7), { p: [0, -0.46, 0.14], r: [-0.6, 0, 0] }),
    [-0.5, -0.17, 0.17, 0.5].map((q) => part(new THREE.ConeGeometry(0.045, 0.34, 5), { p: [Math.sin(q) * 0.14, -0.72, 0.36 + Math.cos(q) * 0.08], r: [FWD + 0.45, 0, -q], glow: 0.5 })),
    part(new THREE.ConeGeometry(0.1, 0.4, 4), { p: [0, -0.28, -0.2], r: [-2.2, 0, 0], s: [0.4, 1, 1], glow: 0.5 }),
  );
}
// ---------- เหยี่ยว (หันไป +z ปีกกางตามแกน x) · ปีกสองท่อนต่อกันที่ข้อ กระพือแล้วปลายปีกตามหลัง ----------
// ขนหนึ่งเส้น: ใบยาวปลายมน โคนที่ 0 ชี้ไป +z · uv.y = 0 โคน 1 ปลาย
function plume(w, len, curl = 0.08) {
  const g = new THREE.PlaneGeometry(1, 1, 2, 7).translate(0, 0.5, 0);
  const a = g.attributes.position;
  for (let i = 0; i < a.count; i += 1) {
    const y = a.getY(i);
    const wide = w * (0.35 + 0.65 * Math.min(1, y * 3)) * Math.sqrt(Math.max(0, 1 - Math.max(0, (y - 0.62) / 0.38) ** 2));
    a.setXYZ(i, a.getX(i) * wide, curl * y * y * len + (Math.abs(a.getX(i)) > 0.1 ? -0.012 : 0), y * len);
  }
  g.computeVertexNormals();
  return g;
}
// ปีกตั้งกลางหลัง (ข้างขวา กางในแนว x-y): ท่อนแขนมีขนรองห้อยลง ท่อนปลายมีขนยาวกางเป็นพัด ซ้อนกันสามชั้นเหมือนปีกนกจริง
export const BACK_WING = { x: 0.62, y: 0.5 }; // ข้อปีกอยู่ห่างจากโคนเท่านี้
export function backWing() {
  // ขนที่ห้อยลง แล้วหมุนออกข้าง turn เรเดียน · z = ชั้นไหน (ชั้นหน้าทับชั้นหลัง)
  const quill = (w, len, x, y, z, turn, curl = 0.05) => part(plume(w, len, curl).rotateX(FWD).rotateZ(turn), { p: [x, y, z] });
  const bone = (a, b, r0, r1) => part(cyl(r1, r0, Math.hypot(b[0] - a[0], b[1] - a[1]), 8), { p: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0], r: [0, 0, Math.atan2(b[1] - a[1], b[0] - a[0]) - FWD] });
  const { x: X, y: Y } = BACK_WING;
  const on = (k) => [X * k, Y * k];
  const row = (n, fn) => Array.from({ length: n }, (_, i) => fn(i / (n - 1), i));
  const arm = join(
    bone([0, 0], [X, Y], 0.075, 0.05),
    row(9, (k, i) => quill(0.19, 0.72 + 0.34 * k, ...on(k), -0.03 - (i % 2) * 0.008, 0.10 + 0.30 * k)),
    row(10, (k, i) => quill(0.16, 0.46 + 0.16 * k, ...on(k), 0.0 - (i % 2) * 0.006, 0.08 + 0.30 * k, 0.03)),
    row(11, (k, i) => quill(0.13, 0.27 + 0.07 * k, ...on(k), 0.03 + (i % 2) * 0.006, 0.05 + 0.30 * k, 0.02)),
    row(12, (k, i) => quill(0.10, 0.14, X * k, Y * k + 0.04, 0.05 + (i % 2) * 0.005, 0.2 + 0.4 * k, 0.02)),
  );
  // ปลายปีก: จุดเริ่มที่ข้อปีก ขนยาวสุดชี้เฉียงขึ้น ไล่ลงมาจนต่อกับขนรอง
  const tip = [0.62, 0.16];
  const hand = join(
    bone([0, 0], tip, 0.05, 0.02),
    row(11, (k, i) => quill(0.17, 1.02 + 0.52 * Math.sin((0.25 + k * 0.62) * Math.PI), tip[0] * k, tip[1] * k, -0.03 - (i % 2) * 0.008, 0.42 + 1.42 * k, 0.09)),
    row(10, (k, i) => quill(0.15, 0.58 + 0.16 * k, tip[0] * k, tip[1] * k, 0.0 - (i % 2) * 0.006, 0.40 + 1.25 * k, 0.04)),
    row(9, (k, i) => quill(0.12, 0.31, tip[0] * k, tip[1] * k + 0.02, 0.03 + (i % 2) * 0.006, 0.38 + 1.1 * k, 0.02)),
    row(8, (k) => quill(0.09, 0.15, tip[0] * k, tip[1] * k + 0.05, 0.05, 0.6 + 0.9 * k, 0.02)),
  );
  return { arm, hand };
}
export const feather = () => part(plume(0.13, 0.42, 0.12));

export const WING = { inner: 0.95 };
export function hawkParts() {
  const two = (fn) => [-1, 1].flatMap(fn);
  const body = join(
    part(new THREE.SphereGeometry(0.22, 14, 10), { s: [0.95, 0.9, 1.9], p: [0, 0, 0.02] }),
    part(new THREE.SphereGeometry(0.17, 12, 9), { s: [1, 1, 1.15], p: [0, 0.1, 0.42] }),
    part(new THREE.ConeGeometry(0.075, 0.2, 7), { p: [0, 0.08, 0.63], r: [FWD, 0, 0], glow: 0.75 }),
    part(new THREE.ConeGeometry(0.05, 0.13, 6), { p: [0, 0.02, 0.7], r: [Math.PI - 0.35, 0, 0], glow: 0.75 }), // จะงอยงุ้มลง
    two((d) => [
      part(new THREE.SphereGeometry(0.032, 8, 6), { p: [d * 0.115, 0.14, 0.52], glow: 1 }),
      part(new THREE.BoxGeometry(0.1, 0.03, 0.17), { p: [d * 0.115, 0.185, 0.5], r: [0.2, d * 0.25, d * -0.45] }), // คิ้วดุ
      part(cyl(0.035, 0.05, 0.24, 6), { p: [d * 0.11, -0.22, 0.06], r: [0.5, 0, 0], glow: 0.75 }),
      [-0.4, 0, 0.4].map((q) => part(new THREE.ConeGeometry(0.022, 0.17, 5), { p: [d * 0.11 + Math.sin(q) * 0.05, -0.33, 0.12 + Math.cos(q) * 0.04], r: [FWD + 0.7, 0, -q], glow: 0.75 })),
    ]),
    Array.from({ length: 7 }, (_, i) => part(plume(0.13, 0.66 - Math.abs(i - 3) * 0.05), { p: [(i - 3) * 0.035, 0.01 - Math.abs(i - 3) * 0.008, -0.34], r: [0, Math.PI + (i - 3) * -0.15, 0] })), // หางพัด
    Array.from({ length: 9 }, (_, i) => part(plume(0.09, 0.2), { p: [Math.sin(i * 0.7) * 0.12, 0.16 - (i % 3) * 0.03, 0.34 - i * 0.03], r: [-0.25, Math.PI + Math.sin(i) * 0.5, 0] })),
  );
  const inner = join(
    part(cyl(0.035, 0.07, WING.inner, 7), { p: [WING.inner / 2, 0.02, 0.1], r: [0, 0, -FWD] }),
    Array.from({ length: 9 }, (_, i) => part(plume(0.17, 0.62 + i * 0.02), { p: [0.08 + i * 0.105, 0, 0.08], r: [0, Math.PI - 0.08 - i * 0.035, 0] })),
    Array.from({ length: 9 }, (_, i) => part(plume(0.15, 0.36, 0.03), { p: [0.06 + i * 0.105, 0.03, 0.11], r: [-0.05, Math.PI - 0.05 - i * 0.03, 0] })),
    Array.from({ length: 9 }, (_, i) => part(plume(0.13, 0.2, 0.02), { p: [0.05 + i * 0.105, 0.055, 0.14], r: [-0.08, Math.PI, 0] })),
  );
  // ขนปลายปีกกางเป็นนิ้วแยกจากกัน จุดเด่นของเหยี่ยว
  const outer = join(
    part(cyl(0.015, 0.038, 0.55, 6), { p: [0.27, 0.01, 0.08], r: [0, 0, -FWD] }),
    Array.from({ length: 8 }, (_, i) => part(plume(0.13, 0.72 + Math.sin((i / 7) * 2.4) * 0.34, 0.13), { p: [0.04 + i * 0.07, 0, 0.08], r: [0, Math.PI - 0.34 - i * 0.155, 0] })),
    Array.from({ length: 7 }, (_, i) => part(plume(0.12, 0.34, 0.03), { p: [0.02 + i * 0.07, 0.03, 0.1], r: [-0.05, Math.PI - 0.25 - i * 0.12, 0] })),
  );
  return { body, inner, outer };
}
// ---------- มือหิน: แขนตั้งจากพื้น ฝ่ามือหงายอยู่บนสุด ----------
export const HAND = { arm: 3.1, palm: 0.95 };
export function handParts() {
  // ทุกข้อเป็นหินก้อนจริงต่อกัน ไม่ใช่ท่อกลม · ก้อนเหลื่อมกันเล็กน้อยให้เห็นรอยต่อ
  const stone = (seed, sx, sy, sz, o = {}) => chunk({ seed, detail: 2, cuts: 14, depth: [0.66, 0.92], rough: 0.05, ...o }).scale(sx, sy, sz);
  const arm = [
    ...Array.from({ length: 6 }, (_, i) => part(stone(3 + i, 0.78 - i * 0.05 + (i % 2) * 0.09, 0.52, 0.7 - i * 0.04), { p: [(i % 2 - 0.5) * 0.14, 0.2 + i * 0.54, (i % 3 - 1) * 0.08], r: [0, i * 1.1, (i % 2 - 0.5) * 0.2] })),
    ...Array.from({ length: 7 }, (_, i) => part(stone(20 + i, 0.26, 0.34, 0.22, { detail: 1 }), { p: [Math.sin(i * 2.1) * 0.62, 0.35 + i * 0.4, Math.cos(i * 2.1) * 0.58], r: [i, i * 2, 0.4] })),
  ];
  const palm = [
    part(stone(11, HAND.palm * 1.18, 0.52, HAND.palm * 1.12, { cuts: 18 }), { p: [0, HAND.arm + 0.06, 0] }),
    ...[-1.15, -0.4, 0.4, 1.15].map((q, i) => part(stone(30 + i, 0.33, 0.3, 0.33, { detail: 1 }), { p: [Math.sin(q) * HAND.palm * 0.86, HAND.arm + 0.3, Math.cos(q) * HAND.palm * 0.86], r: [0, q, 0] })),
  ];
  const seg = (seed, w, h, tip = 1) => {
    const g = stone(seed, w * 1.12, h * 0.6, w * 1.05, { cuts: 16 }).translate(0, h / 2, 0);
    const a = g.attributes.position;
    for (let i = 0; i < a.count; i += 1) { const k = 1 - (1 - tip) * Math.max(0, a.getY(i) / h) ** 1.4; a.setX(i, a.getX(i) * k); a.setZ(i, a.getZ(i) * k); }
    return part(g);
  };
  return { arm: join(arm, palm), bones: [seg(41, 0.3, 0.92), seg(43, 0.25, 0.78), seg(47, 0.21, 0.78, 0.18)] };
}
export const slab = () => part(standing({ seed: 9, detail: 3, cuts: 18, depth: [0.6, 0.9], tip: 0.72, bend: 0.05, wide: 0.72 }).scale(1, 1, 0.6));
export const boulder = () => part(chunk({ seed: 4, detail: 2, cuts: 14 }).scale(0.56, 0.5, 0.56));
// ภูเขาทั้งก้อน: เหลี่ยมใหญ่ชัด ผิวขรุขระกว่าก้อนเล็ก
export const crag = () => part(chunk({ seed: 17, detail: 5, cuts: 26, depth: [0.66, 0.95], rough: 0.035 }));

// ---------- หมากรุก ----------
const lathe = (pts, n = 28) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n);
const FOOT = [[0, 0], [0.52, 0], [0.54, 0.1], [0.46, 0.18], [0.47, 0.25], [0.36, 0.33]];
const band = (r, y) => part(new THREE.TorusGeometry(r, 0.022, 6, 28), { r: [FWD, 0, 0], p: [0, y, 0], glow: 1 });
export const PIECES = {
  rook: () => join(
    part(lathe([...FOOT, [0.29, 0.5], [0.26, 1.1], [0.36, 1.22], [0.42, 1.28], [0.42, 1.5], [0.3, 1.5], [0.3, 1.42], [0, 1.42]])),
    Array.from({ length: 6 }, (_, i) => part(new THREE.BoxGeometry(0.2, 0.17, 0.13), { p: [Math.sin(i * 1.047) * 0.355, 1.57, Math.cos(i * 1.047) * 0.355], r: [0, i * 1.047, 0] })),
    band(0.45, 0.2), band(0.395, 1.25),
  ),
  queen: () => join(
    part(lathe([...FOOT, [0.27, 0.55], [0.19, 1.2], [0.3, 1.34], [0.24, 1.42], [0.24, 1.5], [0.38, 1.86], [0.26, 1.82], [0, 1.9]])),
    Array.from({ length: 8 }, (_, i) => part(new THREE.ConeGeometry(0.075, 0.24, 5), { p: [Math.sin(i * 0.785) * 0.35, 1.95, Math.cos(i * 0.785) * 0.35], r: [0, i * 0.785, 0], glow: 0.6 })),
    part(new THREE.SphereGeometry(0.11, 12, 10), { p: [0, 2.02, 0], glow: 1 }), band(0.45, 0.2), band(0.3, 1.34),
  ),
  knight() {
    const line = [[-0.3, 0], [0.32, 0], [0.27, 0.16], [0.24, 0.36], [0.1, 0.58], [0.2, 0.68], [0.42, 0.6], [0.55, 0.66], [0.57, 0.8], [0.4, 0.98], [0.24, 1.18], [0.17, 1.42], [0.07, 1.2], [-0.1, 1.22], [-0.27, 1.05], [-0.36, 0.78], [-0.36, 0.42]];
    const shape = new THREE.Shape(line.map(([x, y]) => new THREE.Vector2(x, y)));
    const body = new THREE.ExtrudeGeometry(shape, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.09, bevelSize: 0.05, bevelSegments: 3 }).translate(0, 0, -0.1).rotateY(-Math.PI / 2);
    const mane = Array.from({ length: 6 }, (_, i) => part(new THREE.BoxGeometry(0.1, 0.16, 0.16), { p: [0, 0.75 + i * 0.13, -0.43 + i * i * 0.012 + (i > 3 ? 0.06 : 0)], r: [0.4 - i * 0.12, 0, 0], glow: 0.6 }));
    return join(part(lathe([...FOOT, [0, 0.36]])), part(body, { p: [0, 0.3, 0] }), mane, part(new THREE.SphereGeometry(0.05, 8, 6), { p: [0.2, 1.24, 0.24], glow: 1 }), part(new THREE.SphereGeometry(0.05, 8, 6), { p: [-0.2, 1.24, 0.24], glow: 1 }), band(0.45, 0.2));
  },
};
// ---------- แมงกะพรุน ----------
export function jelly() {
  const dome = [[0.001, 0.78], [0.3, 0.74], [0.6, 0.6], [0.85, 0.34], [0.98, 0.06], [1, -0.04], [0.86, 0.02], [0.6, 0.1], [0.001, 0.16]].reverse();
  const strip = (w, len, x, z, turn) => part(new THREE.PlaneGeometry(w, len, 1, 18).translate(0, -len / 2, 0), { p: [x, 0, z], r: [0, turn, 0], glow: 0.5 });
  const fix = (g, u) => { // uv.y = 0 ที่โคน → 1 ที่ปลาย, uv.x ต่างกันทุกเส้นให้ไหวไม่พร้อมกัน
    const { uv } = g.attributes;
    for (let i = 0; i < uv.count; i += 1) uv.setXY(i, u + uv.getX(i) * 0.02, 1 - uv.getY(i));
    return g;
  };
  return join(
    part(lathe(dome, 40)),
    Array.from({ length: 14 }, (_, i) => fix(strip(0.045, 2.3 + (i % 3) * 0.5, Math.cos(i * 0.449) * 0.9, Math.sin(i * 0.449) * 0.9, i * 0.449), i / 14)),
    Array.from({ length: 5 }, (_, i) => fix(strip(0.26, 1.7, Math.cos(i * 1.257) * 0.22, Math.sin(i * 1.257) * 0.22, i * 1.257), 0.5 + i / 9)),
    part(new THREE.IcosahedronGeometry(0.2, 2), { p: [0, 0.38, 0], glow: 1 }),
  );
}
// ---------- เขี้ยว ข้อโซ่ มีดปลายโซ่ กลีบดอก ----------
export function fang() {
  const g = new THREE.ConeGeometry(0.3, 1.9, 10, 8, true).translate(0, 0.95, 0);
  const a = g.attributes.position;
  for (let i = 0; i < a.count; i += 1) a.setZ(i, a.getZ(i) + (a.getY(i) / 1.9) ** 2 * 0.55); // งุ้มเข้าหากลางวง (+z)
  g.computeVertexNormals();
  return part(g);
}
export const link = () => part(new THREE.TorusGeometry(0.075, 0.021, 6, 12).scale(0.72, 1.25, 1));
export const hook = () => join(
  part(new THREE.OctahedronGeometry(0.16).scale(0.62, 2.3, 0.26), { r: [FWD, 0, 0], p: [0, 0, 0.3] }),
  [-1, 1].map((d) => part(new THREE.ConeGeometry(0.05, 0.36, 4), { p: [d * 0.15, 0, 0.02], r: [-FWD - 0.5, 0, d * 0.75], glow: 0.6 })),
  part(new THREE.TorusGeometry(0.08, 0.022, 6, 14), { r: [0, FWD, 0], p: [0, 0, -0.12] }),
);
export const petal = () => part(new THREE.PlaneGeometry(0.17, 0.21, 1, 1));
// ---------- ค้อนเทพ (มือจับที่ 0 หัวค้อนที่ y = 3.4) กับดาวผลึก ----------
export function warhammer() {
  const block = new THREE.CylinderGeometry(0.62, 0.62, 1.25, 8, 1).rotateY(Math.PI / 8);
  const face = (d) => [
    part(cyl(0.78, 0.66, 0.34, 8), { p: [0, 3.4, d * 0.92], r: [d * FWD, 0, 0] }),
    part(new THREE.CylinderGeometry(0.5, 0.5, 0.05, 8), { p: [0, 3.4, d * 1.1], r: [FWD, 0, 0], glow: 1 }),
    part(new THREE.TorusGeometry(0.64, 0.05, 6, 8), { p: [0, 3.4, d * 0.68], r: [0, 0, Math.PI / 8], glow: 1 }),
  ];
  return join(
    part(block, { p: [0, 3.4, 0], r: [FWD, 0, 0] }),
    face(1), face(-1),
    // สายฟ้าสลักข้างหัวค้อน
    [-1, 1].flatMap((d) => [[0.2, 0.2, 0.5], [-0.02, 0, -0.55], [-0.2, -0.2, 0.5]].map(([y, z, r]) => part(new THREE.BoxGeometry(0.06, 0.09, 0.42), { p: [d * 0.58, 3.4 + y, z], r: [r, 0, 0], glow: 1 }))),
    part(cyl(0.11, 0.13, 3.1, 8), { p: [0, 1.4, 0] }),
    Array.from({ length: 5 }, (_, i) => part(new THREE.TorusGeometry(0.135, 0.028, 5, 10), { p: [0, 0.1 + i * 0.22, 0], r: [FWD, 0, 0], glow: i % 2 })),
    part(new THREE.OctahedronGeometry(0.2), { p: [0, -0.28, 0], glow: 1 }),
  );
}
export const star = () => join(
  part(new THREE.OctahedronGeometry(0.5)),
  [[0, 0, 0], [FWD, 0, 0], [0, 0, FWD]].map((r) => part(new THREE.OctahedronGeometry(0.36).scale(0.42, 2.7, 0.42), { r, glow: 1 })),
);
// ---------- ตราหยก: แท่งสี่เหลี่ยมหูห่วงห้อยพู่ (ฐานอยู่ที่ y = 0) ----------
export const stamp = () => join(
  part(new THREE.BoxGeometry(2, 1.5, 2), { p: [0, 0.85, 0] }), part(new THREE.BoxGeometry(2.14, 0.2, 2.14), { p: [0, 0.1, 0] }), part(new THREE.BoxGeometry(1.72, 0.16, 1.72), { p: [0, 1.66, 0] }),
  [0.42, 1.3].flatMap((y) => [0, 1, 2, 3].map((i) => part(new THREE.BoxGeometry(1.7, 0.05, 0.03), { p: [Math.sin(i * FWD) * 1.0, y, Math.cos(i * FWD) * 1.0], r: [0, i * FWD, 0], glow: 1 }))),
  part(cyl(0.34, 0.78, 0.5, 20), { p: [0, 1.96, 0] }), part(cyl(0.3, 0.3, 0.14, 20), { p: [0, 2.26, 0], glow: 1 }),
  part(new THREE.TorusGeometry(0.42, 0.15, 12, 28), { p: [0, 2.72, 0] }), part(new THREE.SphereGeometry(0.2, 14, 10), { p: [0, 3.16, 0] }),
  Array.from({ length: 5 }, (_, i) => part(cyl(0.012, 0.03, 0.9, 5), { p: [0.05 * (i - 2), 2.05, 0.5 + 0.03 * Math.abs(i - 2)], r: [0.12, 0, (i - 2) * 0.05], glow: 1 })), part(new THREE.SphereGeometry(0.09, 10, 8), { p: [0, 2.54, 0.44], glow: 1 }),
);
