import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { mergeMeshes, mergeStatic, sleepWhenHidden } from '../public/lounge-batch.js';

const paint = (color, tint = false) => Object.assign(new THREE.MeshStandardMaterial({ color }), { userData: { tint } });
const box = (material, x = 0) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), material);
  m.position.x = x;
  return m;
};
const meshes = (root) => {
  const list = [];
  root.traverse((o) => o.isMesh && list.push(o));
  return list;
};
const bounds = (root) => new THREE.Box3().setFromObject(root, true);

test('ของนิ่งวัสดุเดียวกันเหลือก้อนเดียว และอยู่ที่เดิมแม้ซ้อนกลุ่มที่หมุนอยู่', () => {
  const root = new THREE.Group(), inner = new THREE.Group(), mat = paint(0x888888);
  root.position.set(3, 1, -2);
  inner.position.set(0, 2, 0);
  inner.rotation.y = 0.7;
  inner.add(box(mat, 4));
  root.add(box(mat), inner);
  const before = bounds(root);
  mergeStatic(root);
  assert.equal(meshes(root).length, 1);
  const after = bounds(root);
  assert.ok(before.min.distanceTo(after.min) < 1e-5 && before.max.distanceTo(after.max) < 1e-5);
});

test('ของซ้ำแบบ InstancedMesh รวมกับชิ้นเดี่ยวได้ จำนวนสามเหลี่ยมเท่าเดิม', () => {
  const root = new THREE.Group(), mat = paint(0x888888), many = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, 3);
  for (let i = 0; i < 3; i += 1) many.setMatrixAt(i, new THREE.Matrix4().makeTranslation(i * 2, 5, 0));
  root.add(many, box(mat));
  mergeStatic(root);
  const [only, ...rest] = meshes(root);
  assert.equal(rest.length, 0);
  assert.equal(only.geometry.index.count / 3, 12 * 4);
});

test('ของที่ขยับ ซ่อน โปร่ง หรือคิดลายเองในวัสดุ ไม่ถูกอบรวม', () => {
  const root = new THREE.Group(), mat = paint(0x888888), glass = Object.assign(paint(0xffffff), { transparent: true }), own = paint(0x111111);
  own.onBeforeCompile = () => {};
  const mover = box(mat), hidden = box(mat);
  mover.userData.live = true;
  hidden.visible = false;
  root.add(mover, hidden, box(glass), box(glass), box(own), box(own));
  mergeStatic(root);
  assert.equal(meshes(root).length, 6);
  assert.equal(mover.matrixAutoUpdate, true);
  assert.ok(mover.parent === root && hidden.parent === root);
});

test('กลุ่มที่ขยับทั้งกลุ่ม ข้างในรวมกันเองได้แต่ตัวกลุ่มยังขยับได้', () => {
  const root = new THREE.Group(), boat = new THREE.Group(), mat = paint(0x888888);
  boat.userData.live = true;
  boat.add(box(mat), box(mat, 2));
  root.add(boat, box(mat));
  mergeStatic(root);
  assert.equal(boat.children.length, 1);
  assert.equal(root.children.length, 2);
  assert.equal(boat.matrixAutoUpdate, true);
});

test('สีคงที่ต่างกันรวมได้โดยเก็บสีไว้ที่จุดยอด ส่วนวัสดุที่มีคนถือไว้เปลี่ยนสีไม่ถูกรวม', () => {
  const root = new THREE.Group(), made = [];
  root.add(box(paint(0xff0000, true)), box(paint(0x0000ff, true), 3), box(paint(0xff0000)), box(paint(0x00ff00)));
  mergeStatic(root, { onMaterial: (m) => made.push(m) });
  assert.equal(meshes(root).length, 3);
  assert.equal(made.length, 1);
  const { color } = meshes(root).find((o) => o.material === made[0]).geometry.attributes;
  assert.deepEqual([color.getX(0), color.getZ(0)], [1, 0]);
  assert.deepEqual([color.getX(color.count - 1), color.getZ(color.count - 1)], [0, 1]);
});

test('ผิวที่ลายผูกกับพิกัดของชิ้นพกพิกัดเดิมไปด้วย ช่องที่สี่เป็น 0 เพื่อบอก shader', () => {
  const mat = paint(0x888888);
  mat.userData.ownSpace = true;
  const a = box(mat, 9), b = box(mat, 4);
  for (const o of [a, b]) o.updateMatrixWorld();
  const { aLp, position } = mergeMeshes([a, b], new THREE.Matrix4()).geometry.attributes;
  assert.equal(aLp.itemSize, 4);
  assert.equal(aLp.getW(0), 0);
  assert.ok(Math.abs(aLp.getX(0)) === 0.5 && Math.abs(position.getX(0) - 9) === 0.5);
});

test('ชิ้นที่กลับด้านด้วยสเกลติดลบ หน้ายังหันออกนอก', () => {
  const mat = paint(0x888888), m = box(mat);
  m.scale.x = -1;
  m.updateMatrixWorld();
  const { index, attributes: { position, normal } } = mergeMeshes([m], new THREE.Matrix4()).geometry;
  const at = (i) => new THREE.Vector3().fromBufferAttribute(position, index.getX(i));
  for (let i = 0; i < index.count; i += 3) {
    const face = at(i + 1).sub(at(i)).cross(at(i + 2).sub(at(i)));
    assert.ok(face.dot(new THREE.Vector3().fromBufferAttribute(normal, index.getX(i))) > 0);
  }
});

test('พื้นที่คลิกเดินได้ไม่ปนกับของอื่น และรายการชี้ไปก้อนรวม', () => {
  const root = new THREE.Group(), mat = paint(0x888888), floor = [box(mat), box(mat, 1)];
  root.add(...floor, box(mat, 9), box(mat, 10));
  mergeStatic(root, { lists: [floor] });
  assert.equal(floor.length, 1);
  assert.ok(floor[0].parent === root && bounds(floor[0]).max.x < 2);
});

test('แมพที่ซ่อนไม่คำนวณตำแหน่ง แต่กลับมาแสดงแล้วต้องตรง', () => {
  const scene = new THREE.Scene(), root = new THREE.Group(), child = box(paint(0));
  root.add(child);
  scene.add(root);
  sleepWhenHidden(root);
  root.visible = false;
  child.position.x = 7;
  scene.updateMatrixWorld();
  assert.equal(child.matrixWorld.elements[12], 0);
  root.visible = true;
  scene.updateMatrixWorld();
  assert.equal(child.matrixWorld.elements[12], 7);
});

test('ของที่ย้ายออกจากฉากหลังเก็บรายการแล้วไม่ถูกตรึง (โดมฟ้าต้องลอยตามกล้องได้)', () => {
  const scene = new THREE.Scene(), root = new THREE.Group(), sky = box(paint(0x88aaff));
  root.add(sky, box(paint(0x888888), 3));
  const only = [...root.children];
  scene.add(root);
  scene.add(sky);
  mergeStatic(root, { only });
  assert.equal(sky.parent, scene);
  assert.equal(sky.matrixAutoUpdate, true);
});
