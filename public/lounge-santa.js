// ซานต้าประจำลานช่วงหิมะ: ร่างเดียวกับผู้เล่น สวมชุดซานต้า ยืนโบกมือข้างถุงของขวัญ
import * as THREE from 'three';
import { mergeStatic } from './lounge-batch.js';
import { createAvatar } from './lounge-model.js';
import { withSurface } from './lounge-surface.js';

const SIZE = 1.14;
const ARM_OUT = 0.5; // กางแขนพ้นพุง (เรเดียน)
const LOOK = { cls: 0, santa: true, back: 1, mood: 0, glasses: 0 };
const FORWARD = new THREE.Vector3(0, 0, 1);

function buildSack(parent) {
  const cloth = withSurface(new THREE.MeshLambertMaterial({ color: 0x8a5a36 }), 'fabric');
  const rope = new THREE.MeshLambertMaterial({ color: 0xe0bd7a });
  const put = (g, mat, x, y, z, turn = 0) => {
    const m = new THREE.Mesh(g, mat);
    m.position.set(x, y, z);
    m.rotation.y = turn;
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const body = new THREE.LatheGeometry([[0, 0], [0.36, 0.02], [0.47, 0.18], [0.46, 0.42], [0.34, 0.68], [0.25, 0.78], [0.31, 0.9], [0.27, 0.92], [0.2, 0.8]].map(([r, y]) => new THREE.Vector2(r, y)), 28);
  const p = body.attributes.position;
  for (let i = 0; i < p.count; i += 1) { // รอยพับผ้า ไม่ให้ดูเป็นแจกันกลึง
    const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.045 * Math.sin(a * 7) * Math.min(1, p.getY(i) * 2);
    p.setX(i, p.getX(i) * k);
    p.setZ(i, p.getZ(i) * k);
  }
  body.computeVertexNormals();
  put(body, cloth, 0, 0, 0);
  put(new THREE.TorusGeometry(0.265, 0.028, 8, 28).rotateX(Math.PI / 2), rope, 0, 0.79, 0);
  const gift = (size, color, x, y, z, turn) => {
    const box = put(new THREE.BoxGeometry(size, size, size), Object.assign(new THREE.MeshLambertMaterial({ color }), { userData: { tint: true } }), x, y, z, turn);
    for (const [w, d] of [[1.03, 0.2], [0.2, 1.03]]) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(size * w, size * 1.03, size * d), rope);
      box.add(band);
    }
  };
  gift(0.24, 0x3f7a4c, -0.08, 0.96, 0.04, 0.4);
  gift(0.2, 0x35609a, 0.12, 0.93, -0.06, -0.5);
  gift(0.34, 0xb3202b, 0.52, 0.17, 0.26, 0.5);
  mergeStatic(parent);
}

export function createSanta(parent, x, z, turn) {
  const root = new THREE.Group();
  root.position.set(x, 0, z);
  root.rotation.y = turn;
  parent.add(root);
  const sack = new THREE.Group();
  sack.position.set(-1.0, 0, -0.35);
  root.add(sack);
  buildSack(sack);
  const avatar = createAvatar(LOOK);
  avatar.root.scale.setScalar(SIZE);
  root.add(avatar.root);
  const parentTurn = new THREE.Quaternion(), out = new THREE.Quaternion(), axis = new THREE.Vector3();
  let arms = null, wait = 2;

  // ท่าของเกมคิดไว้สำหรับลำตัวผอม แขนจึงจมพุง · กางเพิ่มหลังวางท่าทุกเฟรม
  function clearBelly() {
    if (!arms) {
      const found = [1, -1].map((s) => [root.getObjectByName(s > 0 ? 'upperarml' : 'upperarmr'), s]);
      if (!found[0][0]) return;
      arms = found;
    }
    for (const [bone, s] of arms) {
      bone.parent.getWorldQuaternion(parentTurn).invert();
      axis.copy(FORWARD).transformDirection(root.matrixWorld).applyQuaternion(parentTurn);
      bone.quaternion.premultiply(out.setFromAxisAngle(axis, s * ARM_OUT));
    }
  }
  return {
    root,
    update(dt, calm) {
      wait -= dt;
      if (wait <= 0 && !calm) {
        avatar.play('wave');
        wait = 6 + Math.random() * 5;
      }
      avatar.update(dt, {});
      clearBelly();
    },
  };
}
