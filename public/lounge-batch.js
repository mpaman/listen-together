// รวมของนิ่งที่ใช้วัสดุเดียวกันเป็นก้อนเดียว
// คอขวดของลานคือ CPU ที่ต้องเตรียมคำสั่งวาดทีละชิ้น ไม่ใช่จำนวนสามเหลี่ยม รวมแล้วภาพเท่าเดิมแต่เฟรมเรตขึ้นทุกระดับภาพ
// ของที่ขยับหรือซ่อนได้ต้องตั้ง userData.live = true ไม่งั้นจะถูกอบค้างไว้กับที่
import * as THREE from 'three';

const MAX_VERTICES = 60000; // ของซ้ำจำนวนมากใช้ InstancedMesh ต่อไปประหยัดหน่วยความจำกว่า
const SIZES = { position: 3, normal: 3, uv: 2, color: 3, aPiece: 1 };
const live = (o) => o.userData.live || !o.visible;

// วัสดุที่คิดลายหรือการขยับจากเมทริกซ์ของแต่ละชิ้น รวมแล้วภาพจะเปลี่ยน (ยกเว้นชุดที่รับพิกัดเดิมผ่าน aLp)
function plain(material) {
  if (Array.isArray(material) || !material.visible || material.isShaderMaterial) return false;
  return !Object.hasOwn(material, 'onBeforeCompile') || Boolean(material.userData.surfaceKind || material.userData.ownSpace);
}
function canMerge(o) {
  if (!o.isMesh || o.isSkinnedMesh || o.children.length || !plain(o.material)) return false;
  if (o.material.transparent && o.material.depthWrite) return false; // ลำดับซ้อนของโปร่งมีผลกับภาพ
  if (o.userData.decor || o.userData.tiny || o.instanceColor || o.morphTargetInfluences) return false;
  if (!Object.keys(o.geometry.attributes).every((name) => SIZES[name])) return false;
  return o.geometry.attributes.position.count * (o.count ?? 1) <= MAX_VERTICES;
}

// วัสดุที่ตั้ง userData.tint ไว้ (สีคงที่ตลอดเกม) ต่างกันแค่สีก็รวมกันได้ โดยย้ายสีไปอยู่ที่จุดยอด
const LOOK = ['type', 'roughness', 'metalness', 'side', 'flatShading', 'opacity', 'transparent', 'alphaTest', 'bumpScale', 'envMapIntensity'];
const MAPS = ['map', 'bumpMap', 'alphaMap', 'emissiveMap', 'normalMap'];
const isTinted = ({ userData, vertexColors, emissive }) => Boolean(userData.tint && !vertexColors && !(emissive?.getHex() > 0));
const lookOf = (m) => (isTinted(m) ? [m.userData.look, m.userData.surfaceKind, ...LOOK.map((k) => m[k]), ...MAPS.map((k) => m[k]?.uuid)].join() : m.uuid);
function whiteOf(material) {
  const white = material.clone();
  if (Object.hasOwn(material, 'onBeforeCompile')) white.onBeforeCompile = material.onBeforeCompile;
  white.color.set(0xffffff);
  white.vertexColors = true;
  return white;
}

const _m = new THREE.Matrix4(), _n = new THREE.Matrix3(), _v = new THREE.Vector3();
// ตำแหน่งของแต่ละชิ้นเทียบกับก้อนรวม
function placements(o, toRoot) {
  const base = new THREE.Matrix4().multiplyMatrices(toRoot, o.matrixWorld);
  if (!o.isInstancedMesh) return [{ matrix: base, at: _v.setFromMatrixPosition(o.matrixWorld).clone(), scale: new THREE.Vector3(1, 1, 1) }];
  return Array.from({ length: o.count }, (_, i) => {
    o.getMatrixAt(i, _m);
    return { matrix: base.clone().multiply(_m), at: new THREE.Vector3().setFromMatrixPosition(_m), scale: new THREE.Vector3().setFromMatrixScale(_m) };
  });
}

export function mergeMeshes(list, toRoot) {
  const { geometry } = list[0], tinted = list.some((o) => o.material !== list[0].material), names = Object.keys(geometry.attributes), keepLocal = Boolean(list[0].material.userData.ownSpace);
  const material = tinted ? whiteOf(list[0].material) : list[0].material;
  const parts = list.flatMap((o) => placements(o, toRoot).map((p) => ({ ...p, geo: o.geometry, color: o.material.color })));
  const vertices = parts.reduce((n, { geo }) => n + geo.attributes.position.count, 0);
  const corners = parts.reduce((n, { geo }) => n + (geo.index ?? geo.attributes.position).count, 0);
  const out = Object.fromEntries(names.map((name) => [name, new Float32Array(vertices * SIZES[name])]));
  if (keepLocal) Object.assign(out, { aLp: new Float32Array(vertices * 4), aLn: new Float32Array(vertices * 3), aSeed: new Float32Array(vertices * 3) });
  if (tinted) out.color = new Float32Array(vertices * 3);
  const index = new Uint32Array(corners);
  let first = 0, corner = 0;
  for (const { geo, matrix, at, scale, color } of parts) {
    const { position, normal } = geo.attributes, count = position.count;
    _n.getNormalMatrix(matrix);
    for (let i = 0; i < count; i += 1) {
      _v.fromBufferAttribute(position, i).applyMatrix4(matrix).toArray(out.position, (first + i) * 3);
      if (normal) _v.fromBufferAttribute(normal, i).applyMatrix3(_n).normalize().toArray(out.normal, (first + i) * 3);
      if (tinted) color.toArray(out.color, (first + i) * 3);
      if (!keepLocal) continue;
      _v.fromBufferAttribute(position, i).multiply(scale).toArray(out.aLp, (first + i) * 4); // ช่องที่สี่เป็น 0 = บอก shader ว่าใช้พิกัดเดิมชุดนี้
      _v.fromBufferAttribute(normal, i).divide(scale).toArray(out.aLn, (first + i) * 3);
      for (const [k, value] of at.toArray().entries()) { const f = value * 0.37; out.aSeed[(first + i) * 3 + k] = (f - Math.floor(f)) * 7; }
    }
    for (const name of names) {
      if (name === 'position' || name === 'normal') continue;
      const from = geo.attributes[name], size = SIZES[name];
      for (let i = 0; i < count; i += 1) for (let k = 0; k < size; k += 1) out[name][(first + i) * size + k] = from.getComponent(i, k);
    }
    // ชิ้นที่กลับด้านด้วยสเกลติดลบต้องสลับลำดับมุม ไม่งั้นหน้าจะหันเข้าข้างใน
    const n = (geo.index ?? position).count, flip = matrix.determinant() < 0;
    for (let i = 0; i < n; i += 1) {
      const from = flip ? i - (i % 3) + 2 - (i % 3) : i;
      index[corner + i] = first + (geo.index ? geo.index.getX(from) : from);
    }
    first += count;
    corner += n;
  }
  const merged = new THREE.BufferGeometry();
  for (const [name, array] of Object.entries(out)) merged.setAttribute(name, new THREE.BufferAttribute(array, array.length / vertices));
  merged.setIndex(new THREE.BufferAttribute(vertices > 65535 ? index : new Uint16Array(index), 1));
  const mesh = new THREE.Mesh(merged, material);
  for (const key of ['castShadow', 'receiveShadow', 'renderOrder']) mesh[key] = list[0][key];
  return mesh;
}

// onMaterial = เรียกเมื่อเกิดวัสดุใหม่ ให้เจ้าของฉากผูกแสงสะท้อนต่อ
// only = ลูกชั้นแรกที่แตะได้ (ของที่มาทีหลังอาจมีเจ้าของคอยขยับ) · lists = รายการที่อ้างถึงชิ้นเดิม เช่นพื้นที่คลิกเดินได้ จะเปลี่ยนไปชี้ก้อนรวมให้
export function mergeStatic(root, { only = root.children, lists = [], onMaterial = () => {} } = {}) {
  root.updateWorldMatrix(true, true);
  const toRoot = root.matrixWorld.clone().invert(), groups = new Map(), roots = [];
  const visit = (o) => {
    if (live(o)) {
      if (!o.isMesh) roots.push(o);
      return;
    }
    if (canMerge(o)) {
      const key = [lookOf(o.material), o.castShadow, o.receiveShadow, o.renderOrder, lists.map((l) => l.includes(o)), Object.keys(o.geometry.attributes).sort()].join('|');
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(o);
    }
    o.matrixAutoUpdate = false; // อยู่กับที่ ไม่ต้องประกอบเมทริกซ์ใหม่ทุกเฟรม
    o.children.forEach(visit);
  };
  only.filter((o) => o.parent === root).forEach(visit); // โดมฟ้าถูกย้ายออกไปลอยตามกล้องแล้ว ห้ามตรึง
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const mesh = mergeMeshes(list, toRoot);
    mesh.matrixAutoUpdate = false;
    if (mesh.material !== list[0].material) onMaterial(mesh.material);
    for (const target of lists) {
      if (!target.includes(list[0])) continue;
      const rest = target.filter((o) => !list.includes(o));
      target.splice(0, target.length, ...rest, mesh);
    }
    for (const o of list) o.removeFromParent();
    root.add(mesh);
  }
  for (const inner of roots) mergeStatic(inner, { onMaterial });
}

// กลุ่มที่ซ่อนอยู่ (แมพที่ไม่ได้เปิด) ไม่ต้องไล่คำนวณตำแหน่งลูกหลาน · three คำนวณให้แม้มองไม่เห็น
export function sleepWhenHidden(root) {
  const update = root.updateMatrixWorld;
  root.updateMatrixWorld = function updateMatrixWorld(force) {
    if (this.visible) update.call(this, force || this.userData.slept);
    this.userData.slept = !this.visible;
  };
}
