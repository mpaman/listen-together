// ชิ้นแบน (ประกาย ควัน ใบไม้ รอยแตก วงเวท) · หนึ่งชุดวาดด้วยคำสั่งเดียว รูปทรงเลือกจากเลขใน shader
import * as THREE from 'three';
import { BLEND, createSlots } from './slots.js';
import { QUAD_FRAG, QUAD_VERT } from './quad-shaders.js';

export const SHAPE = { star: 0, shard: 1, puff: 2, leaf: 3, needle: 4, crack: 5, rune: 6, splat: 7, burst: 8, flame: 9, bubble: 10, snow: 11, disc: 12, chevron: 13, orb: 14 };
// หันหน้า: view = เข้าหากล้อง · fly = ยืดตามทิศที่บิน · ground = แนบพื้น · face = ตั้งขวางทิศ ry · axis = ยืดตามแกนที่กำหนดแต่ไม่บิน
export const FACE = { view: 0, fly: 1, ground: 2, face: 3, axis: 4 };
const ATTRS = ['iPos', 'iVel', 'iSize', 'iKind', 'iBody', 'iCore', 'iMisc'];
const [POS, VEL, SIZE, KIND, BODY, CORE, MISC] = ATTRS.keys();

export function createQuads(scene, { cap, uniforms, order, ground = false }) {
  const base = new THREE.PlaneGeometry(2, 2);
  const slots = createSlots(base, ATTRS, cap);
  const mat = new THREE.ShaderMaterial({ ...BLEND, uniforms, vertexShader: QUAD_VERT, fragmentShader: QUAD_FRAG, ...(ground ? { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 } : {}) });
  const mesh = new THREE.Mesh(slots.geo, mat);
  mesh.frustumCulled = false; // ตำแหน่งจริงอยู่ในการ์ดจอ three.js จึงเดาขอบเขตไม่ได้
  mesh.renderOrder = order;
  mesh.visible = false;
  mesh.onAfterRender = slots.flushed;
  scene.add(mesh);
  let seed = 0;

  function spawn(o, now) {
    const i = slots.take(now);
    const birth = now + (o.delay ?? 0);
    const [s0, s1 = s0] = Array.isArray(o.size) ? o.size : [o.size ?? 0.3];
    seed = (seed + 0.618034) % 1;
    slots.put(i, POS, o.x, o.y, o.z, birth);
    slots.put(i, VEL, o.vx ?? 0, o.vy ?? 0, o.vz ?? 0, o.life);
    slots.put(i, SIZE, s0, s1, o.stretch ?? 1, o.g ?? 0);
    slots.put(i, KIND, o.shape, o.face ?? FACE.view, o.rot ?? 0, o.spin ?? 0);
    slots.put(i, BODY, o.body.r, o.body.g, o.body.b, o.alpha ?? 1);
    slots.put(i, CORE, o.core.r, o.core.g, o.core.b, o.glow ?? 1);
    slots.put(i, MISC, o.seed ?? seed, o.drag ?? 0, o.fade ?? 0, o.vary ?? 0);
    slots.until[i] = birth + o.life;
    return i;
  }
  return {
    mesh,
    spawn,
    move: (i, x, y, z) => slots.put(i, POS, x, y, z, slots.get(i, POS, 3)),
    // จบก่อนเวลา: ย่นอายุให้เหลือช่วงจาง ไม่หายวับ
    end(i, now, tail = 0.12) {
      const age = now - slots.get(i, POS, 3);
      slots.put(i, VEL, slots.get(i, VEL, 0), slots.get(i, VEL, 1), slots.get(i, VEL, 2), age + tail);
      slots.until[i] = now + tail;
    },
    update: (now) => (mesh.visible = slots.alive(now) > 0),
    alive: slots.alive,
    clear() {
      slots.clear();
      seed = 0;
      mesh.visible = false;
    },
    dispose() {
      scene.remove(mesh);
      slots.geo.dispose();
      base.dispose();
      mat.dispose();
    },
  };
}
