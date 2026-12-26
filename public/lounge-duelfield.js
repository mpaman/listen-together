// ของบนพื้นลานประลองที่หน้าเว็บวาด: กับดัก · พื้นแตก · ลูกแก้วกลางลาน (server ตัดสินว่าใครเหยียบ/เก็บ)
// mesh ธรรมดาทั้งหมด เห็นเท่ากันทุกระดับคุณภาพ
import * as THREE from 'three';
import { ORB, SKILLS } from './arena-rules.js';
import { chunk } from './vfx/rock-geo.js';

const flat = (color, opacity = 1) => new THREE.MeshBasicMaterial({
  color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1, side: THREE.DoubleSide, toneMapped: false,
});
const R = SKILLS.trap.radius;
const JAW_R = R * 0.72;
const GEO = {
  ring: new THREE.RingGeometry(R - 0.08, R, 28).rotateX(-Math.PI / 2),
  jaw: new THREE.TorusGeometry(JAW_R, 0.045, 6, 22).rotateX(Math.PI / 2),
  tooth: new THREE.ConeGeometry(0.05, 0.2, 4).translate(0, 0.1, 0),
  plate: new THREE.CylinderGeometry(R * 0.3, R * 0.3, 0.05, 12),
  orb: new THREE.IcosahedronGeometry(0.36, 2),
  orbRing: new THREE.RingGeometry(ORB.radius - 0.1, ORB.radius, 36).rotateX(-Math.PI / 2),
  bar: new THREE.BoxGeometry(0.42, 0.13, 0.13),
  bolt: new THREE.OctahedronGeometry(0.2).scale(0.6, 1.5, 0.6),
  beam: new THREE.CylinderGeometry(0.28, 0.5, 3.2, 14, 1, true).translate(0, 1.6, 0),
};
const RUBBLE = chunk({ seed: 8, detail: 1, cuts: 11 });
const STONE = new THREE.MeshLambertMaterial({ color: 0x8f857b, emissive: 0x171310, flatShading: true });
const STEEL = new THREE.MeshLambertMaterial({ color: 0x7b8794, emissive: 0x23272f });
// ของเรา = วงเขียวเต็ม · ของศัตรู = เสี้ยวส้มแตกเป็นหยัก ต่างกันทั้งรูปและสี (Man ขอเอาวงแดงออก)
const SIDE_HEX = { mine: 0x63c74d, theirs: 0xffa336 };
const SHARDS = 9;
const RUBBLE_N = 34;
const SIGHT_FADE = 0.7; // เริ่มจางเข้ามาก่อนถึงระยะเห็นชัดกี่เมตร
const ORB_HEX = { heal: 0x4ade80, cd: 0x5aa9ff };
function shardRing() {
  const pos = [];
  for (let i = 0; i < SHARDS; i += 1) {
    const a = (i / SHARDS) * Math.PI * 2;
    const w = (Math.PI / SHARDS) * 0.62;
    for (const [t, r] of [[a - w, R - 0.05], [a + w, R - 0.05], [a, R + 0.2]]) pos.push(Math.cos(t) * r, 0, Math.sin(t) * r);
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
}
const RING_GEO = { mine: GEO.ring, theirs: shardRing() };
export const ORB_NAMES = { heal: `เลือด +${ORB.heal}`, cd: 'สกิลพร้อมใช้' };

function buildTrap(side) {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(RING_GEO[side], flat(SIDE_HEX[side], 0.8));
  ring.position.y = 0.04;
  const jaw = new THREE.Mesh(GEO.jaw, STEEL);
  jaw.position.y = 0.05;
  const plate = new THREE.Mesh(GEO.plate, STEEL);
  plate.position.y = 0.04;
  g.add(ring, jaw, plate);
  for (let i = 0; i < 10; i += 1) {
    const a = (i / 10) * Math.PI * 2;
    const tooth = new THREE.Mesh(GEO.tooth, STEEL);
    tooth.position.set(Math.cos(a) * JAW_R, 0.04, Math.sin(a) * JAW_R);
    g.add(tooth);
  }
  g.userData.ring = ring;
  return g;
}
function buildOrbCore(kind) {
  if (kind !== 'heal') return new THREE.Mesh(GEO.bolt, flat(0xffffff));
  const cross = new THREE.Group();
  for (const rz of [0, Math.PI / 2]) {
    const bar = new THREE.Mesh(GEO.bar, flat(0xffffff));
    bar.rotation.z = rz;
    cross.add(bar);
  }
  return cross;
}
function buildOrb(kind) {
  const g = new THREE.Group();
  const hex = ORB_HEX[kind];
  const ball = new THREE.Mesh(GEO.orb, flat(hex, 0.55));
  const core = buildOrbCore(kind);
  const ring = new THREE.Mesh(GEO.orbRing, flat(hex, 0.8));
  const beam = new THREE.Mesh(GEO.beam, flat(hex, 0.16));
  g.add(ball, core, ring, beam);
  g.userData = { ball, core, ring, beam };
  return g;
}

export function createDuelField({ scene, sfx, fx, toWorld, isMine }) {
  const traps = new Map();
  const zones = []; // พื้นแตก { obj, until }
  let orb = null; // { kind, obj, born }

  function place(obj, x, z) {
    const w = toWorld(x, z);
    obj.position.set(w.x, 0, w.z);
    scene.add(obj);
    return w;
  }
  // วัสดุที่สร้างเฉพาะชิ้น (วงสี) ต้องคืน · STEEL กับ geometry ใช้ร่วม
  function discard(obj) {
    scene.remove(obj);
    obj.traverse((o) => { if (o.material && o.material !== STEEL && o.material !== STONE) o.material.dispose(); });
  }

  function addTrap(t, now) {
    if (traps.has(t.id)) return;
    const obj = buildTrap(isMine(t.by) ? 'mine' : 'theirs');
    const w = place(obj, t.x, t.z);
    traps.set(t.id, { obj, hidden: !isMine(t.by), armAt: now + t.armIn, armed: false });
    if (isMine(t.by)) fx.puff(w.x, 0.1, w.z, { n: 6, spread: 1, up: 0.6, hex: 0xc9bfae });
  }
  function removeTrap({ id, why }) {
    const t = traps.get(id);
    if (!t) return;
    const { x, z } = t.obj.position;
    if (why === 'sprung') {
      fx.spark(x, 0.4, z, { n: 22, speed: 6, hex: 0xffe27a });
    }
    discard(t.obj);
    traps.delete(id);
  }
  function addZone({ x, z, radius, ms }, now) {
    // กองเศษหินจากท่ากระโจน: เห็นเลยว่าทำไมเดินผ่านแล้วหนืด (เดิมเป็นวงฟ้าลอย ๆ ไม่บอกอะไร)
    const obj = new THREE.Group();
    const disc = new THREE.Mesh(new THREE.CircleGeometry(radius, 36).rotateX(-Math.PI / 2), flat(0x2e2721, 0.45));
    disc.position.y = 0.02;
    const rocks = new THREE.InstancedMesh(RUBBLE, STONE, RUBBLE_N);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    for (let i = 0; i < RUBBLE_N; i += 1) {
      const a = i * 2.4;
      const r = radius * Math.sqrt((i + 0.5) / RUBBLE_N);
      const size = 0.09 + ((i * 7) % 5) * 0.035;
      rocks.setMatrixAt(i, m.compose(new THREE.Vector3(Math.cos(a) * r, size * 0.35, Math.sin(a) * r), q.setFromEuler(new THREE.Euler(i, i * 1.7, i * 0.6)), new THREE.Vector3(size * 1.3, size, size * 1.1)));
    }
    rocks.receiveShadow = true;
    obj.add(disc, rocks);
    place(obj, x, z);
    zones.push({ obj, until: now + ms });
  }
  function dropZone(z) {
    z.obj.traverse((o) => { if (o.isInstancedMesh) o.dispose(); else o.geometry?.dispose(); });
    discard(z.obj);
  }
  function setOrb(next, now, quiet = false) {
    if (orb) discard(orb.obj);
    orb = null;
    if (!next) return;
    const obj = buildOrb(next.kind);
    const w = place(obj, next.x, next.z);
    orb = { kind: next.kind, obj, born: now };
    if (quiet) return;
    fx.ring(w.x, 0.06, w.z, { hex: ORB_HEX[next.kind], radius: 2.4, life: 0.7 });
    fx.rise(w.x, 0.2, w.z, { n: 18, radius: 0.5, hex: ORB_HEX[next.kind] });
  }
  function orbTaken() {
    if (!orb) return;
    const { x, z } = orb.obj.position;
    fx.spark(x, 1, z, { n: 20, speed: 5, hex: ORB_HEX[orb.kind] });
    fx.ring(x, 0.06, z, { hex: ORB_HEX[orb.kind], radius: 1.8, life: 0.4 });
    setOrb(null);
  }
  function clear() {
    for (const t of traps.values()) discard(t.obj);
    traps.clear();
    for (const z of zones.splice(0)) dropZone(z);
    setOrb(null);
  }
  // เริ่มแมตช์/เข้ามาดูกลางคัน: วางของตามที่ server บอกทั้งหมด
  function sync(field, now) {
    clear();
    if (!field) return;
    for (const t of field.traps) addTrap(t, now);
    for (const z of field.zones) addZone(z, now);
    setOrb(field.orb, now, true);
  }
  // กับดักของคู่มองไม่เห็นจนกว่าจะเข้าใกล้ (ระยะเดียวกับที่บอกไว้ในคำอธิบาย) · me = ตำแหน่งเรา
  function tick(now, me) {
    for (const t of traps.values()) {
      const near = me ? Math.hypot(me.x - t.obj.position.x, me.z - t.obj.position.z) : 0;
      const seen = t.hidden ? Math.min(1, Math.max(0, (SKILLS.trap.sight - near) / SIGHT_FADE)) : 1;
      t.obj.visible = seen > 0;
      if (!seen) { t.armed ||= now >= t.armAt; continue; }
      t.obj.scale.set(1, seen, 1); // โผล่จากดินขึ้นมาตามระยะที่เข้าใกล้
      const waiting = t.armAt > now;
      // ยังไม่พร้อม = วงกะพริบจาง พร้อมแล้วติดค้าง
      t.obj.userData.ring.material.opacity = waiting ? 0.28 + 0.2 * Math.sin(now / 60) : 0.85;
      if (waiting || t.armed) continue;
      t.armed = true;
      fx.spark(t.obj.position.x, 0.2, t.obj.position.z, { n: 6, speed: 2, hex: 0xffffff });
    }
    for (let i = zones.length - 1; i >= 0; i -= 1) {
      if (now >= zones[i].until) dropZone(zones.splice(i, 1)[0]);
    }
    if (!orb) return;
    const t = (now - orb.born) / 1000;
    const { ball, core, ring, beam } = orb.obj.userData;
    ball.position.y = 1 + Math.sin(t * 2.4) * 0.1;
    core.position.y = ball.position.y;
    core.rotation.y = t * 2;
    ring.position.y = 0.05;
    ring.material.opacity = 0.6 + 0.25 * Math.sin(t * 4);
    beam.material.opacity = 0.14 + 0.05 * Math.sin(t * 3);
  }
  return { addTrap, removeTrap, addZone, setOrb, orbTaken, sync, tick, clear };
}
