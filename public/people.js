// คนหนึ่งคน: กระดูก + ร่าง + ชุด + ผม + แว่น · lounge-model.js สั่งท่าและของในมือ
import * as T from 'three';
import { createRig, loadPack, partGeometry, skinPart, underCap } from './people-pack.js';
import { createPersonMaterial } from './people-material.js';
import { createSkirt } from './people-skirt.js';
import { faceTexture } from './people-face.js';
import { cleanLook, FITS, HAIR_COLORS, HAIRS, SEXES, SKINS } from './people-catalog.js';
import { FLOOR, mix, smooth } from './lounge-motion-pose.js';

const CAPE_LYING = [-.125, -.065, 0];
const HOME = '/models/people/';
const HANDS = [9, 15]; // เลขกลุ่มมือซ้ายและขวาในไฟล์ร่าง (BANDS ใน tools/bodies/human.py)
const url = (name) => `${HOME}${name}.bin`;
// ช่อผมมีเงา กลาง และสว่างต่างกัน คิดจากสีที่ผู้เล่นเลือก ไม่งั้นผมทองหรือชมพูจะมีร่องสีน้ำตาล
const HAIR_TINT = { shade: .68, mid: .88, light: 1.25 };
const shade = (hex, k) => `#${new T.Color(hex).multiplyScalar(k).getHexString()}`;

export function createPerson() {
  const rig = createRig();
  const { root } = rig;
  const paints = {}; // วัสดุแยกตามไฟล์ เพราะแต่ละไฟล์มีตารางสีของตัวเอง
  const paintOf = (slot) => (paints[slot] ??= createPersonMaterial());
  let worn = null; // { look, packs }
  let meshes = [];
  let token = 0;
  let grips = '';
  let face = null, mood = null, blink = 0, nextBlink = 1 + Math.random() * 3;

  function rebuild() {
    for (const mesh of meshes) mesh.removeFromParent();
    const { body, fit, hair, glasses } = worn.packs;
    const hold = HANDS.filter((_, i) => grips[i] === '1');
    const add = (pack, slot, part, hidden, cover) => {
      const mesh = skinPart(partGeometry(pack, part, hidden, cover), rig, paintOf(slot).material, `${slot}-${part}`);
      meshes.push(mesh);
      root.add(mesh);
    };
    meshes = [];
    add(body, 'skin', 'body', [...hold, ...fit.head.hide], fit);
    if (hold.length && !fit.head.gloves) add(body, 'skin', 'grip', [0, 1].filter((i) => grips[i] !== '1'));
    for (const part of fit.head.parts) {
      const at = ['openl', 'openr', 'gripl', 'gripr'].indexOf(part.name); // ถุงมือมีแบบแบกับกำเหมือนมือ
      if (at < 0 || (grips[at % 2] === '1') === at > 1) add(fit, 'fit', part.name);
    }
    if (hair && !fit.head.hood) add(fit.head.cap ? underCap(hair) : hair, 'hair', 'hair');
    if (glasses) add(glasses, 'glasses', 'glasses');
  }

  function paintAll(look, tint) {
    const { fit, hair, glasses } = worn.packs;
    paintOf('skin').paint(0, SKINS[look.skin].hex, 'skin', .07);
    const apply = (slot, pack, change) => pack?.head.tones.forEach(([hex, finish, glow, key, pattern], i) => paintOf(slot).paint(i, change?.(i, key) ?? hex, finish, glow, pattern));
    apply('fit', fit, (i, key) => (tint && key ? tint[key] : null));
    const hairColor = HAIR_COLORS[look.hairColor].hex;
    apply('hair', hair, (i, key) => {
      if (key === 'fixed') return null; // เคราซานต้าขาวเสมอ
      if (i === 0) return hairColor;
      return HAIR_TINT[key] ? shade(hairColor, HAIR_TINT[key]) : null;
    });
    apply('glasses', glasses);
    face = null;
    showFace();
  }
  function showFace() {
    const { look } = worn;
    const key = `${mood ?? look.mood}:${blink > 0}`;
    if (key === face) return;
    face = key;
    paintOf('skin').face(faceTexture({ mood: mood ?? look.mood, sex: SEXES[look.sex].id, brow: shade(HAIR_COLORS[look.hairColor].hex, .62), blink: blink > 0 }));
  }

  // costume = ชุดอาชีพในลานประลอง (ชื่อไฟล์) · tint = สีแยกฝั่งตอนอาชีพซ้ำ
  async function dress(raw, { costume = null, tint = null } = {}) {
    const look = cleanLook(raw ?? {}, () => 0);
    const mine = ++token, sex = SEXES[look.sex].id;
    const want = { body: `body-${sex}`, fit: `${costume ?? FITS[look.fit].id}-${sex}`, hair: `hair-${raw?.npc ?? HAIRS[look.hair].id}`, glasses: look.glasses ? `glasses-${look.glasses}` : null };
    const packs = Object.fromEntries(await Promise.all(Object.entries(want).map(async ([slot, name]) => [slot, name && await loadPack(url(name))])));
    if (mine !== token) return false; // เลือกอย่างอื่นไปแล้วระหว่างโหลด
    worn = { look, packs };
    rebuild();
    paintAll(look, tint);
    return true;
  }
  function setGrip(left, right) {
    const next = `${left ? 1 : 0}${right ? 1 : 0}`;
    if (next === grips) return;
    grips = next;
    if (worn) rebuild();
  }

  // ---------- ผ้าคลุมและหางผมแกว่ง ----------
  const skirt = createSkirt(rig.bones);
  const swing = ['cape1', 'cape2', 'cape3', 'tail1', 'tail2'].map((name) => ({ bone: rig.bones[name], tail: name.startsWith('tail'), x: 0, vx: 0, z: 0, vz: 0 }));
  const turn = new T.Quaternion(), holder = new T.Quaternion(), up = new T.Vector3();
  const swingTo = (s, x, z, dt, stiff, damp) => {
    s.vx += ((x - s.x) * stiff - s.vx * damp) * dt; s.x += s.vx * dt;
    s.vz += ((z - s.z) * stiff - s.vz * damp) * dt; s.z += s.vz * dt;
  };
  // ตอนนั่งพับปลายไปด้านหลัง พอนอนให้ผ้าแนบแผ่นหลังแทนที่จะห้อยลงใต้พื้น
  function drapeCape(bone, index, sit, lie) {
    const fold = smooth((sit - .35) / .65);
    const tuck = 4 * lie * (1 - lie);
    const seated = index === 2 ? 1.08 : .02;
    const lying = CAPE_LYING[index];
    bone.rotation.x = mix(mix(bone.rotation.x, seated, fold), lying, lie);
    bone.rotation.z *= 1 - Math.max(fold, lie);
    if (index === 0) bone.scale.set(1, 1 - tuck * .16, 1 - lie * .47);
  }
  function sway(dt, { speed = 0, lean = 0, air = null, time = 0, flat = 0, sitK = 0, lieK = 0 }) {
    const step = Math.min(dt, .033);
    root.getWorldQuaternion(holder).invert();
    for (const [i, s] of swing.entries()) {
      // ท่อนถัดไปตามข้อแม่อยู่แล้ว วัดมุมโลกเฉพาะจุดเกาะที่อกและศีรษะ
      const first = i === 0 || i === 3;
      if (first) {
        s.bone.parent.getWorldQuaternion(turn).premultiply(holder);
        up.set(0, 1, 0).applyQuaternion(turn);
      }
      const pitch = first ? Math.atan2(up.z, up.y) : 0;
      const roll = first ? Math.atan2(up.x, up.y) : 0;
      const push = (s.tail ? .22 : .34) * Math.min(speed, 2) + (air === null ? 0 : (s.tail ? .3 : .5) * -air) + .03 * Math.sin(time * 2.3 - i);
      const back = (first ? pitch + push : .35 * push) * (1 - flat);
      const low = s.tail ? -.5 : first ? .02 : -.12; // ไม่ให้ผ้าจมเข้าหลัง
      swingTo(s, Math.max(low, Math.min(1.5, back)), roll * .8 - lean * .4, step, s.tail ? 90 : 70, s.tail ? 9 : 11);
      s.bone.rotation.set(Math.max(low, s.x), 0, s.z);
      if (!s.tail) drapeCape(s.bone, i, sitK, lieK);
    }
  }

  return {
    root, rig, dress, setGrip,
    ready: () => Boolean(worn),
    mats: () => Object.values(paints).map((p) => p.material),
    setMood(next) { mood = next; if (worn) showFace(); },
    update(dt, state = {}) {
      rig.relax();
      sway(dt, state);
      skirt(dt, state);
      if (!worn) return;
      nextBlink -= dt;
      if (nextBlink < 0) { blink = .12; nextBlink = 1.8 + Math.random() * 3.6; }
      if (blink > 0) blink -= dt;
      showFace();
    },
    ground: (scale) => -FLOOR * scale,
    dispose() {
      token += 1;
      for (const p of Object.values(paints)) p.material.dispose();
      rig.skeleton.dispose();
      root.removeFromParent();
    },
  };
}

const props = new Map();
// ของแข็งที่ไม่มีกระดูก เช่น อาวุธ · คืนชิ้นใหม่ที่ใช้รูปทรงร่วมกัน
export async function loadProp(name) {
  const pack = await loadPack(url(name));
  if (!props.has(name)) {
    const g = new T.BufferGeometry();
    for (const [key, attr] of Object.entries(pack.attrs)) if (!key.startsWith('skin')) g.setAttribute(key, attr);
    g.setIndex(pack.index);
    const paint = createPersonMaterial();
    pack.head.tones.forEach(([hex, finish, glow], i) => paint.paint(i, hex, finish, glow));
    const mesh = new T.Mesh(g, paint.material);
    mesh.scale.setScalar(1 / 12000);
    mesh.castShadow = mesh.receiveShadow = true;
    g.boundingSphere = new T.Sphere(new T.Vector3(), 30000);
    props.set(name, mesh);
  }
  const holder = new T.Group();
  holder.add(props.get(name).clone());
  return holder;
}
