// อ่านไฟล์ร่างและชุด (.bin จาก tools/bodies) แล้วผูกกับกระดูกชุดเดียวที่ใช้ทั้งชายและหญิง
// ผิวปั้นในท่า A แต่ระบบท่าอ่านกระดูกตอนแขนกางตรง จึงคิดจุดผูกเองที่นี่
import * as T from 'three';
import { SHIN, THIGH } from './lounge-motion-pose.js';
import { SKIRT } from './people-skirt.js';

const DOWN = Math.PI * 50 / 180; // แขนลงกี่องศาตอนปั้น ต้องตรงกับ ARM_DOWN ใน tools/bodies/human.py
export const JOINTS = {
  hips: [null, 0, .406, 0], spine: ['hips', 0, .192, 0], chest: ['spine', 0, .375, 0], head: ['chest', 0, .268, 0],
  upperarm: ['chest', .212, .134, 0], lowerarm: ['upperarm', .2425 * 1.18, 0, 0], wrist: ['lowerarm', .2595 * 1.19, 0, 0],
  upperleg: ['hips', .171, .113, 0], lowerleg: ['upperleg', 0, -.2271 * THIGH, 0], foot: ['lowerleg', 0, -.1494 * SHIN, 0],
};
// ข้อครึ่งมุม: หมุนครึ่งเดียวของข้อจริง เนื้อและผ้าตรงข้อจึงไม่ยุบตอนงอมาก
const HALF = { shoulderhalf: 'upperarm', elbowhalf: 'lowerarm', hiphalf: 'upperleg', kneehalf: 'lowerleg' };
const LIMBS = ['upperarm', 'lowerarm', 'wrist', 'upperleg', 'lowerleg', 'foot', ...Object.keys(HALF)];
export const BONE_NAMES = ['hips', 'spine', 'chest', 'head', ...['l', 'r'].flatMap((s) => LIMBS.map((n) => n + s)), 'cape1', 'cape2', 'cape3', 'tail1', 'tail2', ...Object.keys(SKIRT)];
// ผ้าคลุมและหางผม: ข้อเสริมที่แกว่งตามแรง ตำแหน่งวัดจากพื้นที่ของโมเดล
const SWING = { cape1: ['chest', 0, 1.10, -.135], cape2: ['cape1', 0, .80, -.165], cape3: ['cape2', 0, .50, -.185], tail1: ['head', 0, 1.851, -.323], tail2: ['tail1', 0, 1.60, -.53], ...SKIRT };
const ARM = new Set(['upperarm', 'lowerarm', 'wrist', 'elbowhalf', 'shoulderhalf']);

function restPoint(name, side) {
  const [parent, x, y, z] = JOINTS[name];
  const p = parent ? restPoint(parent, side) : new T.Vector3();
  return p.add(new T.Vector3(x * side, y, z));
}

// inverse bind ของท่า A: หมุนทั้งแขนลงรอบหัวไหล่
const TRUNK = new Set(['hips', 'spine', 'chest', 'head']);
const BIND = BONE_NAMES.map((full) => {
  if (SWING[full]) return new T.Matrix4().makeTranslation(...SWING[full].slice(1)).invert();
  const side = !TRUNK.has(full) && full.endsWith('r') ? -1 : 1;
  const name = TRUNK.has(full) ? full : full.slice(0, -1);
  const at = restPoint(HALF[name] ?? name, side);
  const m = new T.Matrix4().makeTranslation(at);
  if (ARM.has(name)) {
    const s = restPoint('upperarm', side);
    const drop = new T.Matrix4().makeTranslation(s).multiply(new T.Matrix4().makeRotationZ(-side * DOWN)).multiply(new T.Matrix4().makeTranslation(s.clone().negate()));
    m.premultiply(drop);
  }
  return m.invert();
});

export function createRig() {
  const root = new T.Group();
  root.name = 'person';
  const bones = {};
  const make = (name, parent, x, y, z) => {
    const b = new T.Bone();
    b.name = name;
    b.position.set(x, y, z);
    parent.add(b);
    bones[name] = b;
    return b;
  };
  for (const [name, [parent, x, y, z]] of Object.entries(JOINTS)) {
    if (['hips', 'spine', 'chest', 'head'].includes(name)) make(name, parent ? bones[parent] : root, x, y, z);
    else for (const [s, k] of [['l', 1], ['r', -1]]) make(name + s, bones[bones[parent] ? parent : parent + s], x * k, y, z);
  }
  const halves = [];
  for (const [name, of] of Object.entries(HALF)) {
    for (const s of ['l', 'r']) {
      const full = bones[of + s];
      const half = make(name + s, full.parent, ...full.position);
      const drop = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), of === 'upperarm' ? (s === 'l' ? -DOWN : DOWN) : 0);
      halves.push({ half, full, drop });
    }
  }
  const at = new T.Vector3(), rest = { hips: restPoint('hips', 1), head: restPoint('head', 1), chest: restPoint('chest', 1) };
  for (const [name, [parent, ...p]] of Object.entries(SWING)) {
    rest[name] = new T.Vector3(...p);
    make(name, bones[parent], ...at.copy(rest[name]).sub(rest[parent]));
  }
  // จุดถือของ: ด้ามขนานแกนหน้า ห่างข้อมือเท่ากับ GRIP ใน lounge-motion-pose.js
  const socket = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3(-1, 0, 0), new T.Vector3(0, 0, 1), new T.Vector3(0, 1, 0)));
  for (const [s, k] of [['l', 1], ['r', -1]]) make('handslot' + s, bones['wrist' + s], .17 * k, -.058, 0).quaternion.copy(socket);
  const skeleton = new T.Skeleton(BONE_NAMES.map((n) => bones[n]), BIND);
  // เรียกทุกเฟรมหลังวางท่า · ไหล่คิดครึ่งทางจากท่า A ที่ปั้นไว้ ไม่ใช่จากแขนกางตรง
  function relax() {
    for (const { half, full, drop } of halves) half.quaternion.copy(drop).slerp(full.quaternion, .5);
  }
  relax();
  return { root, bones, skeleton, relax };
}

const cache = new Map();
export function loadPack(url) {
  if (!cache.has(url)) {
    const job = fetch(url).then((r) => {
      if (!r.ok) throw Error(`โหลด ${url} ไม่ได้ (${r.status})`);
      return r.arrayBuffer();
    }).then((buffer) => ({ ...readPack(buffer), id: url }));
    job.catch(() => cache.delete(url)); // เน็ตสะดุดแล้วลองใหม่ได้
    cache.set(url, job);
  }
  return cache.get(url);
}

export function readPack(buffer) {
  const view = new DataView(buffer);
  if (view.getUint32(0, false) !== 0x50504c31) throw Error('ไฟล์โมเดลผิดรูปแบบ');
  const headSize = view.getUint32(4, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 8, headSize)));
  const at = 8 + headSize, bytes = head.verts * 20;
  const i8 = new T.InterleavedBuffer(new Int8Array(buffer, at, bytes), 20);
  const u8 = new T.InterleavedBuffer(new Uint8Array(buffer, at, bytes), 20);
  const i16 = new T.InterleavedBuffer(new Int16Array(buffer, at, bytes / 2), 10);
  const index = new T.BufferAttribute(new (head.wide ? Uint32Array : Uint16Array)(buffer.slice(at + bytes)), 1);
  const attrs = {
    position: new T.InterleavedBufferAttribute(i16, 3, 0, false),
    paint: new T.InterleavedBufferAttribute(u8, 2, 6, false), // เลขสี, เงาซอก
    normal: new T.InterleavedBufferAttribute(i8, 3, 8, true),
    warm: new T.InterleavedBufferAttribute(u8, 1, 11, true),
    skinIndex: new T.InterleavedBufferAttribute(u8, 4, 12, false),
    skinWeight: new T.InterleavedBufferAttribute(u8, 4, 16, true),
  };
  return { head, attrs, index };
}

const UNIT = new T.Matrix4().makeScale(1 / 12000, 1 / 12000, 1 / 12000); // ตำแหน่งในไฟล์เป็นเลขจำนวนเต็ม
const UNSEEN = new T.Sphere(new T.Vector3(), 1e9);
const shapes = new Map(); // รูปทรงใช้ร่วมกันทุกคนที่แต่งเหมือนกัน
// hidden = เลขกลุ่มที่ไม่ต้องวาด · cover = ชุดที่คลุมผิวอยู่ (head.cover เป็นบิตละสามเหลี่ยม)
export function partGeometry(pack, partName, hidden = [], cover = null) {
  const key = [pack.id, partName, hidden, cover?.id ?? ''].join('|');
  if (shapes.has(key)) return shapes.get(key);
  const part = pack.head.parts.find((p) => p.name === partName);
  const g = new T.BufferGeometry();
  for (const [name, attr] of Object.entries(pack.attrs)) g.setAttribute(name, attr);
  const all = pack.index.array, first = part.ranges[0][1], keep = [];
  const mask = cover?.head.cover && Uint8Array.from(atob(cover.head.cover), (c) => c.charCodeAt(0));
  for (const [id, start, count] of part.ranges) {
    if (hidden.includes(id)) continue;
    for (let i = start; i < start + count; i += 3) {
      const n = (i - first) / 3;
      if (!mask || !(mask[n >> 3] >> (n & 7) & 1)) keep.push(all[i], all[i + 1], all[i + 2]);
    }
  }
  g.setIndex(new T.BufferAttribute(new all.constructor(keep), 1));
  g.boundingSphere = UNSEEN;
  shapes.set(key, g);
  return g;
}
// หมวกใช้โดมทรงเดียวกัน จึงเก็บผมที่กดลงแล้วแยกไว้ทรงละชุด ไม่แก้จุดของผู้เล่นที่ไม่ได้สวมหมวก
const tuckedHair = new WeakMap();
export function underCap(pack) {
  if (tuckedHair.has(pack)) return tuckedHair.get(pack);
  const src = pack.attrs.position;
  const position = new T.BufferAttribute(new Int16Array(src.count * 3), 3);
  for (let i = 0; i < src.count; i++) {
    const x = src.getX(i), y = src.getY(i), z = src.getZ(i);
    const above = Math.max(0, y / 12000 - 1.83);
    const top = 1.83 + above * .62;
    // ขอบในเล็กกว่าโดมเผื่อระยะระหว่างหน้าสามเหลี่ยมและช่อผมที่แกว่ง
    const limit = Math.sqrt(Math.max(0, 1 - ((top - 1.904) / .247) ** 2));
    const radius = Math.hypot(x / (12000 * .414), z / (12000 * .377));
    const shrink = radius > limit ? (1 - limit / radius) * Math.min(1, above / .065) : 0;
    position.setXYZ(i, x * (1 - shrink), above ? top * 12000 : y, z * (1 - shrink));
  }
  const result = { ...pack, id: pack.id + '-cap', attrs: { ...pack.attrs, position } };
  tuckedHair.set(pack, result);
  return result;
}

export function skinPart(geometry, rig, material, name) {
  const mesh = new T.SkinnedMesh(geometry, material);
  mesh.name = name;
  mesh.bind(rig.skeleton, UNIT);
  mesh.frustumCulled = false; // ท่านอนและบินออกนอกกรอบเดิมได้
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
