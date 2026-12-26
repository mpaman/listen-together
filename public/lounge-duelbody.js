// สถานะบนตัวละคร 3D: มึน = ดาววนรอบหัว · ลอย = วงลมใต้ตัว · ตรึง = น้ำแข็ง/ปากกับดักหนีบขา
// มึนจากหิน = เศษหินวนรอบหัว · หนืด = โคลนกับเศษหินเกาะข้อเท้า · ไฟไหม้ = เปลวไฟเกาะตัว ทุกคนเห็น · กับดัก = เถาวัลย์
// ช้า = วงฟ้าหนืดที่เท้า · พิษ = ฟองเขียว · เลือดไหล = หยดแดง
// ตัวหลักของทุกสถานะเป็น mesh ไม่พึ่ง bloom → เห็นเท่ากันทุกระดับคุณภาพ · อนุภาคเป็นแค่ของเสริม
import * as THREE from 'three';
import { STATUSES } from './arena-rules.js';
import { chunk } from './vfx/rock-geo.js';

const flat = (color, opacity = 1) => new THREE.MeshBasicMaterial({
  color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1, side: THREE.DoubleSide, toneMapped: false,
});
function starGeo(r) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i += 1) {
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const d = i % 2 ? r * 0.45 : r;
    shape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * d, Math.sin(a) * d);
  }
  return new THREE.ShapeGeometry(shape);
}
// เปลวไฟหนึ่งลิ้น: หยดน้ำแบน ปลายแหลมขึ้นบน
function flameGeo() {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(0.2, 0.02, 0.17, 0.26, 0.02, 0.55);
  shape.bezierCurveTo(-0.02, 0.36, -0.2, 0.28, -0.15, 0.1);
  shape.bezierCurveTo(-0.13, 0.03, -0.07, 0, 0, 0);
  return new THREE.ShapeGeometry(shape, 8);
}
// ใช้ร่วมทั้งห้อง สร้างครั้งเดียว
const GEO = {
  star: starGeo(0.17),
  orbit: new THREE.TorusGeometry(0.46, 0.015, 5, 28).rotateX(Math.PI / 2),
  ring: new THREE.RingGeometry(0.6, 0.74, 28).rotateX(-Math.PI / 2),
  thin: new THREE.RingGeometry(0.8, 0.88, 28).rotateX(-Math.PI / 2),
  ice: new THREE.ConeGeometry(0.15, 0.75, 5).translate(0, 0.36, 0),
  tooth: new THREE.ConeGeometry(0.06, 0.34, 4).translate(0, 0.17, 0),
  jaw: new THREE.TorusGeometry(0.4, 0.05, 6, 20).rotateX(Math.PI / 2),
  puddle: new THREE.CircleGeometry(0.62, 24).rotateX(-Math.PI / 2),
  stone: chunk({ seed: 6, detail: 1, cuts: 10 }).scale(0.13, 0.11, 0.13),
  vine: new THREE.TorusGeometry(0.3, 0.045, 6, 22, Math.PI * 1.7).rotateX(Math.PI / 2),
  thorn: new THREE.ConeGeometry(0.03, 0.15, 4).translate(0, 0.07, 0),
  flame: flameGeo(),
};
const MAT = {
  star: flat(STATUSES.stun.hex),
  orbit: flat(STATUSES.stun.hex, 0.45),
  launch: flat(STATUSES.launch.hex, 0.75),
  ice: new THREE.MeshPhongMaterial({ color: 0xbfeaff, emissive: 0x2f86bf, specular: 0xffffff, shininess: 80, transparent: true, opacity: 0.85, flatShading: true }),
  steel: new THREE.MeshLambertMaterial({ color: 0x8b97a4, emissive: 0x2a2f38 }),
  frost: flat(0x8fe3ff, 0.45),
  rock: new THREE.MeshLambertMaterial({ color: 0x8f857b, emissive: 0x1a1512, flatShading: true }),
  vine: new THREE.MeshLambertMaterial({ color: 0x3f7d2c, emissive: 0x12330c }),
  mud: flat(0x5b4a39, 0.6),
  fireOut: flat(0xff6a14, 0.85),
  fireIn: flat(0xffd34d, 0.95),
  slow: flat(STATUSES.slow.hex, 0.75),
  poison: flat(STATUSES.poison.hex, 0.6),
  bleed: flat(0xb01828, 0.55),
};

function buildStun() {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(GEO.orbit, MAT.orbit));
  for (let i = 0; i < 3; i += 1) g.add(new THREE.Mesh(GEO.star, MAT.star));
  return g;
}
// เปลวไฟเกาะตัว: ห้าลิ้นล้อมลำตัว ลิ้นนอกส้ม ลิ้นในเหลือง
function buildBurn() {
  const g = new THREE.Group();
  for (let i = 0; i < 6; i += 1) {
    const lick = new THREE.Group();
    const inner = new THREE.Mesh(GEO.flame, MAT.fireIn);
    inner.scale.setScalar(0.55);
    inner.position.set(0, 0.02, 0.01);
    lick.add(new THREE.Mesh(GEO.flame, MAT.fireOut), inner);
    g.add(lick);
  }
  return g;
}
function buildMire() {
  const g = new THREE.Group();
  const mud = new THREE.Mesh(GEO.puddle, MAT.mud);
  mud.scale.setScalar(0.85);
  g.add(mud, ...ringOf(6, 0.3, (i) => {
    const rock = new THREE.Mesh(GEO.stone, MAT.rock);
    rock.rotation.set(i, i * 2, 0);
    rock.scale.setScalar(0.7 + (i % 3) * 0.3);
    return rock;
  }));
  return g;
}
function ringOf(n, radius, make) {
  const list = [];
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2;
    const m = make(i, a);
    m.position.set(Math.cos(a) * radius, 0, Math.sin(a) * radius);
    list.push(m);
  }
  return list;
}
function buildRoot(look) {
  const g = new THREE.Group();
  if (look === 'none') return new THREE.Group(); // ท่านั้นวาดของตัวเองที่เท้าแล้ว
  if (look === 'vine') {
    // เถาวัลย์สามเส้นพันขาขึ้นไป มีหนามแทงออก
    for (let i = 0; i < 3; i += 1) {
      const loop = new THREE.Mesh(GEO.vine, MAT.vine);
      loop.position.y = 0.12 + i * 0.2;
      loop.rotation.set(0.16 * (i - 1), i * 2.1, 0.12);
      loop.scale.setScalar(1.1 - i * 0.1);
      g.add(loop);
    }
    g.add(...ringOf(9, 0.32, (i, a) => {
      const thorn = new THREE.Mesh(GEO.thorn, MAT.vine);
      thorn.rotation.set(Math.sin(a) * 1.3, 0, Math.cos(a) * -1.3);
      thorn.position.y = 0.15 + (i % 3) * 0.18;
      return thorn;
    }));
    return g;
  }
  if (look === 'trap') {
    const jaw = new THREE.Mesh(GEO.jaw, MAT.steel);
    jaw.position.y = 0.06;
    g.add(jaw, ...ringOf(12, 0.38, (i, a) => {
      const tooth = new THREE.Mesh(GEO.tooth, MAT.steel);
      tooth.rotation.set(Math.sin(a) * -0.75, 0, Math.cos(a) * 0.75); // เอียงเข้าหาขา
      return tooth;
    }));
    return g;
  }
  const base = new THREE.Mesh(GEO.puddle, MAT.frost);
  base.position.y = 0.03;
  g.add(base, ...ringOf(8, 0.36, (i, a) => {
    const spike = new THREE.Mesh(GEO.ice, MAT.ice);
    spike.rotation.set(Math.sin(a) * -0.4, 0, Math.cos(a) * 0.4);
    spike.scale.set(1, 0.75 + (i % 3) * 0.22, 1);
    return spike;
  }));
  return g;
}
const BUILD = {
  stun: buildStun,
  launch: () => new THREE.Mesh(GEO.thin, MAT.launch),
  root: buildRoot,
  slow: () => new THREE.Mesh(GEO.ring, MAT.slow),
  mire: buildMire,
  burn: buildBurn,
  poison: () => new THREE.Mesh(GEO.thin, MAT.poison),
  bleed: () => new THREE.Mesh(GEO.puddle, MAT.bleed),
};
const EVERY = { burn: 110, poison: 170, bleed: 230, slow: 200 }; // อนุภาคทุกกี่ ms
const GROUND_Y = { mire: 0.04, launch: 0.07, slow: 0.06, poison: 0.05, bleed: 0.035, root: 0.02 };

export function createBodyFx({ scene, sfx, avatars, book, calm }) {
  const live = new Map(); // `${id}:${kind}` → { obj, nextAt, born }
  const looks = new Map(); // ไอดี → หน้าตาของการตรึงล่าสุด ('ice' | 'trap' | 'none')

  function drop(key) {
    const it = live.get(key);
    if (!it) return;
    scene.remove(it.obj);
    live.delete(key);
  }
  function particles(kind, e) {
    const { x, z } = e.pos;
    const y = e.viewY;
    const n = calm() ? 2 : 4;
    if (kind === 'burn') {
      sfx.embers(x, y + 0.7, z, { n, speed: 0.5, up: 1.8, size: [0.12, 0.03], hex: 0xffb347, hex2: 0xe2420a, g: -1.5, life: 0.7, jitter: 0.5 });
      sfx.fog(x, y + 1.5, z, { n: 1, speed: 0.2, up: 0.9, size: [0.2, 0.55], life: 0.8, hex: 0x2b2624, fade: 0.35 });
    }
    if (kind === 'poison') sfx.embers(x, y + 0.5, z, { n, speed: 0.4, up: 1.1, size: [0.17, 0.07], hex: 0x9dff5a, hex2: 0x2f8a1e, g: -0.6, life: 0.9, jitter: 0.6 });
    if (kind === 'bleed') sfx.embers(x, y + 1, z, { n, speed: 0.6, up: 0.6, size: [0.13, 0.05], hex: 0xff3b4a, hex2: 0x7a0c18, g: 9, life: 0.7, jitter: 0.4 });
    if (kind === 'slow') sfx.fog(x, y + 0.12, z, { n: 2, speed: 0.35, up: 0.25, size: [0.3, 0.8], life: 0.8, hex: 0x6a9cff, fade: 0.4, ringR: 0.3 });
  }
  function pose(it, kind, age, e) {
    const still = calm();
    it.obj.position.set(e.pos.x, (GROUND_Y[kind] ?? 0) + (kind === 'root' ? e.viewY : 0), e.pos.z);
    if (kind === 'stun') {
      it.obj.position.y = e.viewY + 1.95;
      for (let i = 1; i < it.obj.children.length; i += 1) {
        const a = age * (still ? 1.5 : 5) + (i / 3) * Math.PI * 2;
        const star = it.obj.children[i];
        star.position.set(Math.cos(a) * 0.46, Math.sin(age * 6 + i) * 0.05, Math.sin(a) * 0.46);
        star.rotation.y = -a + Math.PI / 2;
      }
      return;
    }
    if (kind === 'burn') {
      it.obj.position.y = e.viewY;
      it.obj.children.forEach((lick, i) => {
        const a = (i / 6) * Math.PI * 2 + 0.4;
        const beat = still ? 0.5 : 0.5 + 0.5 * Math.sin(age * (9 + i) + i * 2.3);
        lick.position.set(Math.cos(a) * 0.27, 0.3 + (i % 3) * 0.36, Math.sin(a) * 0.27);
        lick.rotation.y = -a + Math.PI / 2;
        lick.scale.set(0.8 + beat * 0.3, 0.75 + beat * 0.6, 1);
      });
      return;
    }
    if (kind === 'root') {
      const k = Math.min(1, age / 0.12); // โผล่เร็ว เด้งเกินนิดเดียวแล้วเข้าที่
      it.obj.scale.setScalar(k < 1 ? Math.max(0.01, k * 1.15) : 1);
      return;
    }
    it.obj.scale.setScalar(still ? 1 : 1 + Math.sin(age * 7) * 0.08);
  }

  function tick(now) {
    const want = new Set();
    for (const [id, e] of avatars) {
      for (const s of book.active(id, now)) {
        if (!BUILD[s.kind]) continue; // ตราที่ท่านั้นวาดเองแล้ว (ตราล่า ตราประหาร) มีแค่ไอคอน
        const key = `${id}:${s.kind}`;
        want.add(key);
        let it = live.get(key);
        if (!it) {
          it = { obj: BUILD[s.kind](looks.get(id)), nextAt: 0, born: now };
          scene.add(it.obj);
          live.set(key, it);
        }
        pose(it, s.kind, (now - it.born) / 1000, e);
        if (EVERY[s.kind] && now >= it.nextAt) {
          it.nextAt = now + EVERY[s.kind];
          particles(s.kind, e);
        }
      }
    }
    for (const key of [...live.keys()]) if (!want.has(key)) drop(key);
  }
  return {
    tick,
    setRootLook: (id, look) => looks.set(id, look),
    clear() {
      for (const key of [...live.keys()]) drop(key);
      looks.clear();
    },
  };
}
