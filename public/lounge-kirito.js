import * as THREE from 'three';
import { blade } from './lounge-kuro.js';

// พิกัดหน่วยเดิมของ kirito.glb (creator234) ในท่ากางแขน สูง 83.84 หน่วย
function rig() {
  const bones = [];
  function joint(parent, x, y, z) {
    const bone = new THREE.Bone();
    bone.position.set(x, y, z);
    parent?.add(bone);
    bone.userData.index = bones.length;
    bones.push(bone);
    return bone;
  }
  const hips = joint(null, 0, 41, -1.6);
  const chest = joint(hips, 0, 9, 0);
  const head = joint(chest, 0, 20, 0);
  const sides = [-1, 1].map(sign => {
    const arm = joint(chest, sign * 7, 16, 0);
    const elbow = joint(arm, sign * 13, 0, 0);
    const thigh = joint(hips, sign * 4, 0, 0);
    const knee = joint(thigh, 0, -20, 0);
    const boot = joint(knee, 0, -17, 0);
    return { sign, arm, elbow, thigh, knee, boot };
  });
  hips.updateMatrixWorld(true);
  return { hips, chest, head, sides, skeleton: new THREE.Skeleton(bones) };
}

function skin(source, body) {
  const geometry = source.geometry.clone();
  const pos = geometry.attributes.position;
  const indices = new THREE.Uint16BufferAttribute(new Uint16Array(pos.count * 4), 4);
  const weights = new THREE.Float32BufferAttribute(new Float32Array(pos.count * 4), 4);
  const smooth = THREE.MathUtils.smoothstep;
  for (let i = 0; i < pos.count; i++) {
    const x = Math.abs(pos.getX(i));
    const y = pos.getY(i);
    const side = body.sides[pos.getX(i) > 0 ? 1 : 0];
    function blend(a, b, t) {
      indices.setXY(i, a.userData.index, b.userData.index);
      weights.setXY(i, 1 - t, t);
    }
    // ผมและใบหน้าเป็นคนละชิ้นกับคอ ต้องหมุนตามศีรษะทั้งหมด
    if (/hair|face|eye/i.test(source.name)) blend(body.head, body.head, 0);
    else if (y > 60 && x > 5) {
      if (x < 13) blend(body.chest, side.arm, smooth(x, 5, 9));
      else blend(side.arm, side.elbow, smooth(x, 17, 23));
    } else if (y > 64) blend(body.chest, body.head, smooth(y, 67, 71));
    else if (y > 42) blend(body.hips, body.chest, smooth(y, 43, 54));
    else if (y > 29) blend(side.thigh, body.hips, smooth(y, 34, 42));
    else if (y > 10) blend(side.knee, side.thigh, smooth(y, 17, 25));
    else blend(side.boot, side.knee, smooth(y, 3, 9));
  }
  geometry.setAttribute('skinIndex', indices);
  geometry.setAttribute('skinWeight', weights);
  const mesh = new THREE.SkinnedMesh(geometry, source.material);
  mesh.name = source.name;
  mesh.bind(body.skeleton, new THREE.Matrix4());
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

export function createKirito(scene) {
  const body = rig();
  const root = new THREE.Group();
  root.name = 'Kirito';
  root.add(body.hips);
  // เอาเฉพาะผิวตัวละคร ป้องกันแสงจากไฟล์ต้นทางเปลี่ยนสีลานทั้งฉาก
  scene.traverse(part => {
    if (part.isMesh) root.add(skin(part, body));
  });
  root.scale.setScalar(2.19 / 83.84);
  for (const side of body.sides) {
    const sword = blade(side.sign);
    sword.scale.setScalar(31);
    sword.position.set(13 * side.sign, 0, 0);
    sword.rotation.set(.47, 0, -side.sign * .81);
    side.elbow.add(sword);
    side.sword = sword;
  }

  let phase = 0;
  let stride = 0;
  let jump = 0;
  function update(dt, { speed, air, seated }, armed) {
    const run = THREE.MathUtils.smoothstep(speed, 1, 1.7);
    stride = THREE.MathUtils.damp(stride, Math.min(1, speed), 14, dt);
    jump = THREE.MathUtils.damp(jump, air === null ? 0 : 1, 22, dt);
    phase += dt * (9 + 4 * run) * stride;
    const walk = stride * (1 - jump);
    const swing = Math.sin(phase) * walk;
    body.hips.position.y = seated ? 21 : 41 - 2.1 * Math.abs(swing);
    body.chest.rotation.set(.16 * run + .08 * jump, -.15 * swing, 0);
    body.head.rotation.x = -body.chest.rotation.x * .75;
    for (const side of body.sides) {
      const { sign, arm, elbow, thigh, knee, boot, sword } = side;
      const step = sign * swing;
      const lift = Math.max(0, sign * Math.cos(phase)) * walk;
      thigh.rotation.x = seated ? -1.5 : step * (.57 + run * .27) - lift * .46 - jump * (.58 + sign * .43);
      knee.rotation.x = seated ? 1.5 : lift * (.84 + run * .48) + jump * .96;
      boot.rotation.x = -(thigh.rotation.x + knee.rotation.x) * .8;
      arm.rotation.set(-step * .57, 0, -sign * (1.31 - jump * .46));
      elbow.rotation.y = -sign * (.19 + .44 * run);
      sword.visible = !armed && !seated;
    }
  }
  return { root, update };
}
