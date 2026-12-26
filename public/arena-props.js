// หน้าตาของในลานใหญ่ (โหมดเหลือคนสุดท้าย): เสา ซากกำแพง ประตูศาลเจ้า พุ่มไม้ โคมหิน และของนอกกำแพง
// ขนาดที่ชนมาจาก arena-rules.js เหมือนลานเดิม ที่นี่แค่วาดให้พอดีกล่อง · ชิ้นหนึ่งรวมเป็นก้อนเดียวต่อวัสดุ จำนวนครั้งที่วาดจะได้ไม่พุ่งตามขนาดลาน
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const BIG_THEMES = {
  colosseum: { tiles: [0xd8b98a, 0xc9a878], center: 0xa9764f, wall: 0xa8835c, block: 0xe6d5b5, cap: 0xc4a477, trim: 0xe0b45c, base: 0xb08a60, dust: 0xe0c79c, leaf: 0x7d8f4e, wood: 0x8a5a3c, glow: 0xffd08a },
  shrine: { tiles: [0x8aa17c, 0x7b946f], center: 0xd9cfae, wall: 0x6d5a4a, block: 0x939aa4, cap: 0xbcc3c8, trim: 0xb8583f, base: 0x6b7f62, dust: 0xb9c7a0, leaf: 0x4f7a46, wood: 0xc2503a, glow: 0xffdf9e },
};
// ลายพื้น: วงแหวนซ้อนรอบอนุสาวรีย์ · ทางเดินทรายเชื่อมประตูทั้งสี่
export const bigTile = (map, x, z) => {
  const d = Math.hypot(x, z);
  if (map === 'colosseum') return (d > 3.2 && d < 4.7) || (d > 7.6 && d < 9.1) || (d > 12 && d < 13.5);
  return d < 3.8 || Math.min(Math.abs(x), Math.abs(z)) < 1.4;
};

const at = (geo, x, y, z, { ry = 0, rz = 0 } = {}) => {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (rz) g.rotateZ(rz);
  if (ry) g.rotateY(ry);
  return g.translate(x, y, z);
};
const slab = (w, h, d, r = 0.08) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, Math.min(w, h, d) * 0.45));
const drum = (top, bottom, h, n = 14) => new THREE.CylinderGeometry(top, bottom, h, n);
const wob = (p, k) => { const v = Math.sin(p.x * 12.9 + p.z * 78.2 + k * 37.7) * 43758.5; return v - Math.floor(v); };

// แต่ละแบบคืน { วัสดุ: [ชิ้น] } พิกัดรอบศูนย์กลางของกล่อง
const LOOKS = {
  monument: (p) => ({
    cap: [at(slab(p.sx * 2, 0.35, p.sz * 2), 0, 0.17, 0), at(slab(p.sx * 1.5, 0.3, p.sz * 1.5), 0, 0.5, 0), at(new THREE.OctahedronGeometry(0.34), 0, p.h + 0.4, 0)],
    block: [at(new THREE.CylinderGeometry(0.42, 0.85, p.h - 0.9, 4), 0, 0.65 + (p.h - 0.9) / 2, 0, { ry: Math.PI / 4 }), ...[0, 1, 2, 3].map((i) => at(slab(0.42, 0.9, 0.42), Math.cos(i * Math.PI / 2 + Math.PI / 4) * p.sx * 1.12, 0.75, Math.sin(i * Math.PI / 2 + Math.PI / 4) * p.sz * 1.12))],
  }),
  column: (p) => {
    const whole = p.h > 2;
    return {
      cap: [at(slab(p.sx * 2, 0.24, p.sz * 2), 0, 0.12, 0), ...(whole ? [at(slab(p.sx * 1.95, 0.26, p.sz * 1.95), 0, p.h, 0)] : [])],
      block: [at(drum(0.4, 0.46, p.h - 0.2), 0, 0.2 + (p.h - 0.2) / 2, 0), at(drum(0.5, 0.5, 0.14), 0, 0.31, 0),
        ...(whole ? [at(drum(0.5, 0.42, 0.18), 0, p.h - 0.2, 0)] : [at(drum(0.18, 0.38, 0.3, 7), 0.06, p.h + 0.12, 0.04)])],
    };
  },
  ruin: (p) => {
    const long = p.sx > p.sz;
    const len = Math.max(p.sx, p.sz) * 2;
    const deep = Math.min(p.sx, p.sz) * 2;
    const parts = [0.62, 1, 0.8, 0.45].map((tall, i) => {
      const s = -len / 2 + (i + 0.5) * (len / 4);
      return at(slab(len / 4 - 0.03, p.h * tall, deep), long ? s : 0, (p.h * tall) / 2, long ? 0 : s, { ry: long ? 0 : Math.PI / 2 });
    });
    return { block: parts, cap: [at(slab(len, 0.22, deep + 0.12), 0, 0.11, 0, { ry: long ? 0 : Math.PI / 2 }), at(slab(len / 4 + 0.08, 0.16, deep + 0.12), long ? -len / 8 : 0, p.h + 0.05, long ? 0 : -len / 8, { ry: long ? 0 : Math.PI / 2 })] };
  },
  rubble: (p) => ({
    block: [at(slab(p.sx * 1.7, p.h * 0.6, p.sz * 1.6, 0.12), 0, p.h * 0.3, 0, { ry: 0.1 }), at(drum(0.4, 0.4, p.sx * 1.6), 0.1, p.h * 0.6 + 0.3, 0.1, { rz: Math.PI / 2, ry: 0.5 })],
    cap: [0, 1, 2].map((i) => at(new THREE.DodecahedronGeometry(0.24 + wob(p, i) * 0.14), Math.cos(i * 2.1) * p.sx * 0.75, 0.2, Math.sin(i * 2.1) * p.sz * 0.75)),
  }),
  gate: (p) => ({ wood: [at(drum(0.2, 0.24, p.h), 0, p.h / 2, 0)], cap: [at(drum(0.3, 0.34, 0.35), 0, 0.17, 0)] }),
  hedge: (p) => {
    const long = p.sx > p.sz;
    const len = Math.max(p.sx, p.sz) * 2;
    const deep = Math.min(p.sx, p.sz) * 2;
    return {
      cap: [at(slab(p.sx * 2, 0.24, p.sz * 2), 0, 0.12, 0)],
      leaf: [at(slab(p.sx * 1.9, p.h * 0.75, p.sz * 1.8, 0.25), 0, 0.2 + p.h * 0.37, 0),
        ...[0, 1, 2, 3, 4].map((i) => { const s = (i - 2) * (len / 5); return at(new THREE.IcosahedronGeometry(deep * (0.46 + wob(p, i) * 0.1), 1), long ? s : 0, p.h * 0.85 + wob(p, i + 9) * 0.12, long ? 0 : s); })],
    };
  },
  boulder: (p) => ({
    block: [at(new THREE.DodecahedronGeometry(1, 1).scale(p.sx, p.h * 0.62, p.sz), 0, p.h * 0.42, 0, { ry: 0 }), at(new THREE.DodecahedronGeometry(0.42), p.sx * 0.6, 0.22, p.sz * 0.55)],
    leaf: [at(new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2.6).scale(p.sx * 0.75, p.h * 0.62, p.sz * 0.75), -p.sx * 0.08, p.h * 0.47, 0)],
  }),
  lantern: (p) => ({
    block: [at(slab(p.sx * 1.9, 0.2, p.sz * 1.9), 0, 0.1, 0), at(drum(0.13, 0.17, 0.8), 0, 0.6, 0), at(slab(0.56, 0.12, 0.56), 0, 1.03, 0), at(new THREE.ConeGeometry(0.52, 0.34, 4), 0, 1.62, 0, { ry: Math.PI / 4 })],
    glow: [at(slab(0.36, 0.36, 0.36), 0, 1.27, 0)],
  }),
};

// คืนชิ้นที่ต้องวาดของสิ่งกีดขวางหนึ่งอัน [[ชื่อวัสดุ, geometry]]
export function propParts(p) {
  return Object.entries(LOOKS[p.look](p)).map(([mat, list]) => [mat, mergeGeometries(list)]);
}
// คานประตูศาลเจ้า: พาดระหว่างเสาคู่ อยู่เหนือหัว จึงไม่มีผลกับการชน
export function gateBeams(obstacles) {
  const posts = obstacles.filter((p) => p.look === 'gate');
  const beams = [];
  for (const [i, a] of posts.entries()) {
    const b = posts.slice(i + 1).find((q) => Math.hypot(q.x - a.x, q.z - a.z) < 4);
    if (!b) continue;
    const ry = Math.abs(a.x - b.x) > 0.1 ? 0 : Math.PI / 2;
    const [x, z] = [(a.x + b.x) / 2, (a.z + b.z) / 2];
    beams.push(at(slab(5, 0.26, 0.42), x, a.h + 0.1, z, { ry }), at(slab(4.1, 0.2, 0.24), x, a.h - 0.55, z, { ry }));
  }
  return beams.length ? mergeGeometries(beams) : null;
}

// ของนอกกำแพงด้านหนึ่ง คิดให้ด้าน +z แล้วหมุนไปอีกสามด้าน · กล้องถอยออกไปอยู่ตรงนั้นได้ จึงแยกกลุ่มไว้ซ่อนทีละด้าน
export function outerParts(map, half) {
  if (map === 'colosseum') {
    // อัฒจันทร์สามขั้นกับซุ้มโค้งด้านบน
    const block = (half * 2) / 5; // เว้นช่องบันไดระหว่างบล็อก ไม่งั้นเป็นแท่งยาวเรียบ ๆ
    const steps = [0, 1, 2].flatMap((i) => [-2, -1, 0, 1, 2].map((b) => at(slab(block - 0.7, 0.9 + i * 0.85 - 0.25 * Math.round(wob({ x: b, z: i }, 5)), 1.45), b * block, (0.9 + i * 0.85) / 2 - 0.2, half + 2.1 + i * 1.5)));
    const posts = Array.from({ length: 8 }, (_, i) => at(drum(0.3, 0.36, 2.6, 10), -half + 1 + i * ((half * 2 - 2) / 7), 3.6, half + 5.1));
    const broken = [[-half / 2, half], [half * 0.62, half * 0.6]].map(([x, w]) => at(slab(w, 0.45, 0.9), x, 5.1, half + 5.1));
    return [['cap', mergeGeometries(steps)], ['block', mergeGeometries([...posts, ...broken])]];
  }
  const pines = Array.from({ length: 9 }, (_, i) => {
    const w = wob({ x: i, z: half }, 3);
    return { x: -half + 1.2 + i * ((half * 2 - 2.4) / 8), z: half + 2.6 + (i % 2) * 2 + w, s: 0.85 + w * 0.5 };
  });
  return [
    ['trunk', mergeGeometries(pines.map((p) => at(drum(0.14, 0.2, 1.2, 7), p.x, 0.5, p.z)))],
    ['leaf', mergeGeometries(pines.flatMap((p) => [0, 1, 2].map((k) => at(new THREE.ConeGeometry((1.35 - k * 0.34) * p.s, 1.5 * p.s, 9), p.x, 1.3 + k * 0.95 * p.s, p.z))))],
  ];
}
