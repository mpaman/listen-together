import * as T from 'three';
import { buildWardrobeWingRig } from './lounge-wardrobe-wings.js';
import { SPIN_SECONDS } from './sky-stride.js';

const TAU = Math.PI * 2;
const GOLD = 0xffce57, PEARL = 0xfff1b2, ICE = 0x69fff2;
const ease = (n, a, b) => T.MathUtils.smoothstep(n, a, b);
const color = (hex, opacity = 1) => new T.MeshBasicMaterial({
  color:hex, transparent:true, opacity, depthWrite:false, side:T.DoubleSide,
});

function band(radius, width, tone) {
  return new T.Mesh(new T.RingGeometry(radius - width, radius, 96), color(tone));
}

// ใช้ชุดผลึกเดียวทั้งวง ลดจำนวนครั้งที่ส่งงานวาดไปยังการ์ดจอ
function jewels(total, tone, pose) {
  const parts = new T.InstancedMesh(new T.OctahedronGeometry(), color(tone), total);
  const v = new T.Object3D();
  for (let i = 0; i < total; i++) {
    const a = i * TAU / total;
    pose(v, i, a);
    v.updateMatrix();
    parts.setMatrixAt(i, v.matrix);
  }
  return parts;
}

function crown() {
  const halo = new T.Group();
  halo.position.set(0, 1.28, -.87);
  const rays = jewels(48, GOLD, (v, i, a) => {
    const size = i % 4 === 0 ? .63 : .23;
    v.rotation.z = -a;
    v.position.set(Math.sin(a) * 1.98, Math.cos(a) * 1.98, 0);
    v.scale.set(.047, size, .035);
  });
  const gems = jewels(16, ICE, (v, i, a) => {
    v.position.set(Math.sin(a) * 1.65, Math.cos(a) * 1.65, 0);
    v.rotation.z = -a;
    v.scale.set(.048, i % 4 === 0 ? .18 : .086, .043);
  });
  halo.add(rays, gems, band(1.46,.018,PEARL), band(1.76,.045,GOLD), band(1.84,.012,PEARL));
  return halo;
}

function sparks(light) {
  const count = light ? 96 : 208;
  const motes = jewels(count, PEARL, (v, i, a) => {
    const r = 1 + (i*7%31)/11;
    v.position.set(Math.cos(a)*r, Math.sin(a)*r, (i*23%47)/18 - 1.5);
    v.rotation.z = a;
    const s = .014 + .016 * (i%4);
    v.scale.set(s, s*.35, s*.42);
  });
  const tint = new T.Color();
  for (let i = 0; i < count; i++) motes.setColorAt(i, tint.setHex([ICE, GOLD, PEARL][i%3]));
  motes.position.y = 1.15;
  return motes;
}

function wind() {
  const stream = jewels(15, ICE, (v, i, a) => {
    v.position.set(.34 * Math.cos(a), .58 + .42*Math.sin(a), -.85 - (i%4)*.23);
    v.scale.set(.012, .014, .58 + .12*(i%5));
  });
  stream.material.opacity = .84;
  return stream;
}

export function createSpectacle(scene, light = false) {
  const effect = new T.Group();
  const wings = buildWardrobeWingRig('seraph');
  wings.mount.matrixAutoUpdate = true;
  wings.mount.position.set(0, .18, .05);
  wings.mount.scale.setScalar(.83);
  const halo = crown(), burst = sparks(light);
  const wave = band(1, .067, GOLD), leap = band(1, .085, ICE);
  wave.rotation.x = leap.rotation.x = -Math.PI/2;
  const stream = wind();
  effect.add(wings.mount, halo, burst, wave);
  effect.visible = stream.visible = leap.visible = false;
  scene.add(effect, stream, leap);
  let last = 0;

  function move(feet, yaw, state, calm) {
    stream.visible = !calm && state.dash;
    stream.rotation.y = yaw;
    stream.position.copy(feet);
    if (state.burst !== last) {
      last = state.burst;
      leap.position.copy(feet);
      leap.position.y += .07;
    }
    leap.visible = !calm && state.spin > 0;
    leap.scale.setScalar(.26 + (1 - state.spin / SPIN_SECONDS)*1.16);
    leap.material.opacity = state.spin / SPIN_SECONDS;
  }

  function show(feet, time, calm) {
    effect.visible = time >= 0;
    if (!effect.visible) return;
    const t = calm ? 2.5 : time;
    const k = ease(t,.15,.99);
    effect.position.copy(feet);
    effect.scale.setScalar(.025 + .975*k);
    wings.update(ease(t,.34,1.12),t);
    halo.rotation.z = (1-k)*.68 + t*.12;
    const r = ease(t,.55,2.45);
    burst.scale.setScalar(.03 + 1.24*r);
    burst.rotation.z = r*.48;
    burst.material.opacity = ease(t,.48,.72)*(1-ease(t,1.54,2.44));
    burst.visible = burst.material.opacity > 0;
    wave.scale.setScalar(.1 + 4*ease(t,.24,1.46));
    wave.material.opacity = 1-ease(t,.54,1.48);
    wave.visible = wave.material.opacity > 0;
    wave.position.y = .035 - victoryLift(t,calm);
  }
  return { move, show };
}

export function victoryLift(t, calm) {
  return t < 0 || calm ? 0 : ease(t,.12,.86) * (.56+.052*Math.sin(t*3.3));
}

// ถอยกล้องให้ปีกอยู่ในกรอบทั้งจอแนวตั้งและแนวนอน
export function finishCamera(camera, feet, t, calm) {
  const k = calm ? 1 : ease(t,0,.85);
  const distance = Math.max(5.7,6.25 / camera.aspect);
  camera.position.lerp(new T.Vector3(feet.x,feet.y+1.52,feet.z+distance), k);
  camera.lookAt(feet.x, feet.y + 1.06, feet.z);
}
