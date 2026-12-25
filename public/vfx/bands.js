// แถบโค้ง (รอยฟัน วงกระแทก กำแพง ลำพุ่ง เกลียวลม โล่) · แผ่นเดียวกันทั้งหมด ดัดทรงใน shader จึงวาดรวมครั้งเดียว
import * as THREE from 'three';
import { BLEND, createSlots } from './slots.js';
import { BAND_FRAG, BAND_VERT } from './band-shaders.js';

// arc = โค้งแนวราบรอบตัว · wall = กำแพงโค้งตั้ง · beam = ลำตรงหันเข้ากล้อง · helix = เกลียวรอบแกนพุ่ง
export const FORM = { arc: 0, wall: 1, beam: 2, helix: 3 };
export const STYLE = { blade: 0, shock: 1, wind: 2, magic: 3, shadow: 4, guardSword: 5, guardHammer: 6, guardStaff: 7, guardBow: 8, guardDagger: 9, lance: 10, burstWall: 11, iceWall: 12, slab: 13 };
const ATTRS = ['iPos', 'iTurn', 'iLife', 'iForm', 'iBody', 'iCore', 'iMore'];
const [POS, TURN, LIFE, SHAPE, BODY, CORE, MORE] = ATTRS.keys();
const q = new THREE.Quaternion();
const e = new THREE.Euler();

function strip(n) {
  const geo = new THREE.BufferGeometry();
  const pos = [];
  const idx = [];
  for (let i = 0; i <= n; i += 1) {
    pos.push(i / n, 0, 0, i / n, 1, 0);
    if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  return geo;
}

export function createBands(scene, { cap, uniforms, order }) {
  const base = strip(56);
  const slots = createSlots(base, ATTRS, cap);
  const mat = new THREE.ShaderMaterial({ ...BLEND, uniforms, vertexShader: BAND_VERT, fragmentShader: BAND_FRAG });
  const mesh = new THREE.Mesh(slots.geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = order;
  mesh.visible = false;
  mesh.onAfterRender = slots.flushed;
  scene.add(mesh);
  let seed = 0;

  // ry = หันทางไหน · pitch = ก้มเงย · tilt = เอียงใบ (รอบแกนพุ่ง)
  function turn(i, ry = 0, pitch = 0, tilt = 0) {
    q.setFromEuler(e.set(pitch, ry, tilt, 'YXZ'));
    slots.put(i, TURN, q.x, q.y, q.z, q.w);
  }
  function spawn(o, now) {
    const i = slots.take(now);
    const birth = now + (o.delay ?? 0);
    const [r0, r1 = r0] = Array.isArray(o.r) ? o.r : [o.r ?? 1];
    seed = (seed + 0.618034) % 1;
    slots.put(i, POS, o.x, o.y, o.z, birth);
    turn(i, o.ry, o.pitch, o.tilt);
    slots.put(i, LIFE, o.life, o.form ?? 0, o.style ?? 0, o.seed ?? seed);
    slots.put(i, SHAPE, r0, r1, o.width ?? 0.4, o.arc ?? Math.PI * 2);
    slots.put(i, BODY, o.body.r, o.body.g, o.body.b, o.alpha ?? 1);
    slots.put(i, CORE, o.core.r, o.core.g, o.core.b, o.glow ?? 1);
    slots.put(i, MORE, o.h ?? 0, (o.sweep ?? 0) * (o.flip ? -1 : 1), o.taper ?? 0, o.spin ?? 0);
    slots.until[i] = birth + o.life;
    return i;
  }
  return {
    mesh,
    spawn,
    turn,
    move: (i, x, y, z) => slots.put(i, POS, x, y, z, slots.get(i, POS, 3)),
    end(i, now, tail = 0.14) {
      const age = now - slots.get(i, POS, 3);
      slots.put(i, LIFE, age + tail, slots.get(i, LIFE, 1), slots.get(i, LIFE, 2), slots.get(i, LIFE, 3));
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
