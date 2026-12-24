// ชุดชิ้นส่วนของด่านบนเมฆ: รวมทุกชิ้นที่ทรงและวัสดุเดียวกันเป็นคำสั่งวาดเดียว
// createKit = ฉากนิ่ง วางครั้งเดียว · createPool = ของขยับ เขียนตำแหน่งใหม่ทุกเฟรม
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { withSurface } from './lounge-surface.js';

export const TAU = Math.PI * 2;
export const HUE = {
  oak: 0xb98350, walnut: 0x7a4f30, rope: 0xd9c08c, brass: 0xe2a94a, copper: 0xc1693e, iron: 0x4f5566,
  sail: 0xf2e6c8, teal: 0x2f8f8d, rust: 0xc4523a, rock: 0x6f6680, rockDark: 0x514a63, rockWarm: 0x867a86,
  grass: 0x7fae4e, moss: 0x4c8a4d, glow: 0xffd98a, mint: 0x5ff0d4, red: 0xff4a4a, night: 0x23242c,
};

// ใบขนนก: แผ่นรียาวโค้งนิด มีก้านกลาง โคนอยู่ที่ศูนย์ ปลายชี้ +z หนาพอให้เห็นจากด้านข้าง
function featherShape() {
  const g = new T.SphereGeometry(1, 12, 8);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const x = p.getX(i), y = p.getY(i), t = (p.getZ(i) + 1) / 2;
    const wide = Math.sin(Math.PI * Math.min(1, t * 0.93 + 0.07)) ** 0.7 * 0.24;
    p.setXYZ(i, x * wide, y * 0.035 + (1 - Math.abs(x)) * 0.03 - t * t * 0.12, t);
  }
  g.computeVertexNormals();
  return g;
}

// ใบเรือสามเหลี่ยมป่อง โคนติดเสา ปลายชี้ +x ใช้เป็นปีกกระเช้าและธง
function sailShape() {
  const g = new T.PlaneGeometry(1, 1, 8, 5);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const u = p.getX(i) + 0.5, v = p.getY(i) + 0.5;
    p.setXYZ(i, u, (v - 0.5) * (1 - u * 0.72), Math.sin(u * Math.PI) * 0.09 * Math.sin(v * Math.PI));
  }
  g.computeVertexNormals();
  return g;
}

export const shapes = {
  box: new RoundedBoxGeometry(1, 1, 1, 1, 0.06),
  disc: new T.CylinderGeometry(1, 1, 1, 32),
  keg: new T.CylinderGeometry(1, 0.84, 1, 20, 3),
  rod: new T.CylinderGeometry(1, 1, 1, 8),
  hoop: new T.TorusGeometry(1, 0.05, 8, 40),
  rock: new T.DodecahedronGeometry(1, 1),
  ball: new T.SphereGeometry(1, 16, 12),
  cone: new T.ConeGeometry(1, 1, 14),
  shard: new T.ConeGeometry(1, 1, 5),
  feather: featherShape(),
  sail: sailShape(),
};

function material(skin, local) {
  if (skin === 'glow') return new T.MeshBasicMaterial();
  const kind = { wood: 'wood', rock: 'stone', cloth: 'fabric', metal: 'gold', grass: 'grass', leaf: 'leaf', feather: 'feather' }[skin];
  const m = new T.MeshLambertMaterial({ side: skin === 'cloth' || skin === 'feather' ? T.DoubleSide : T.FrontSide });
  // ลายพิกัดโลกจะไหลบนของที่ขยับ จึงติดลายเฉพาะฉากนิ่ง
  return kind && !local ? withSurface(m, kind) : m;
}

const up = new T.Vector3(0, 1, 0);

// wood = คูณความสว่างไม้ · แสงในลานนุ่มกว่าบนเมฆ ไม้สีเดียวกันจึงดูเกือบดำถ้าไม่ชดเชย
export function createKit(scene, decorate = () => {}, { wood = 1 } = {}) {
  const batches = new Map();
  function add(shape, skin, color, [x, y, z], [w, h = w, d = w], [rx = 0, ry = 0, rz = 0] = []) {
    const key = shape + '|' + skin;
    if (!batches.has(key)) batches.set(key, []);
    const obj = new T.Object3D();
    obj.position.set(x, y, z);
    obj.scale.set(w, h, d);
    obj.rotation.set(rx, ry, rz, 'YXZ');
    batches.get(key).push({ obj, color });
    return obj;
  }
  function beam(a, b, radius, color, skin = 'wood') {
    const from = new T.Vector3(...a), v = new T.Vector3(...b).sub(from);
    const mid = from.addScaledVector(v, 0.5);
    const obj = add('rod', skin, color, mid.toArray(), [radius, v.length(), radius]);
    obj.quaternion.setFromUnitVectors(up, v.normalize());
    return obj;
  }
  function finish() {
    const color = new T.Color();
    for (const [key, items] of batches) {
      const [shape, skin] = key.split('|');
      const mesh = new T.InstancedMesh(shapes[shape], material(skin, false), items.length);
      mesh.castShadow = skin !== 'glow';
      mesh.receiveShadow = skin !== 'glow';
      items.forEach(({ obj, color: c }, i) => {
        obj.updateMatrix();
        mesh.setMatrixAt(i, obj.matrix);
        mesh.setColorAt(i, color.set(c).multiplyScalar(skin === 'wood' ? wood : 1));
      });
      mesh.computeBoundingSphere();
      mesh.userData.kit = true;
      decorate(mesh, skin);
      scene.add(mesh);
    }
    batches.clear();
  }
  return { add, beam, finish };
}

export function createPool(scene, sizes) {
  const tmp = new T.Object3D(), color = new T.Color();
  tmp.rotation.order = 'YXZ';
  const pools = new Map(Object.entries(sizes).map(([key, max]) => {
    const [shape, skin] = key.split('|');
    const mesh = new T.InstancedMesh(shapes[shape], material(skin, true), max);
    mesh.frustumCulled = false; // ตำแหน่งเปลี่ยนทุกเฟรม กรอบเดิมใช้ไม่ได้
    mesh.receiveShadow = skin !== 'glow';
    mesh.setColorAt(0, color.set(0xffffff));
    scene.add(mesh);
    return [key, { mesh, n: 0, max }];
  }));
  return {
    begin() { for (const p of pools.values()) p.n = 0; },
    put(shape, skin, c, [x, y, z], [w, h = w, d = w], [rx = 0, ry = 0, rz = 0] = []) {
      const p = pools.get(shape + '|' + skin);
      if (p.n >= p.max) throw new Error('ชิ้นส่วนขยับเกินจำนวนที่จองไว้: ' + shape + '|' + skin);
      tmp.position.set(x, y, z);
      tmp.scale.set(w, h, d);
      tmp.rotation.set(rx, ry, rz);
      tmp.updateMatrix();
      p.mesh.setMatrixAt(p.n, tmp.matrix);
      p.mesh.setColorAt(p.n, color.set(c));
      p.n += 1;
    },
    end() {
      for (const { mesh, n } of pools.values()) {
        mesh.count = n;
        mesh.visible = n > 0;
        mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
      }
    },
  };
}
