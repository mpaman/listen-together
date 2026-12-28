// หน้าตาของโหมดผูกโซ่: ปุ่มชวนที่ช่างปีก การ์ดรับคำชวน และเส้นโซ่เหล็กระหว่างสองคน
// ฟิสิกส์กับการคุยกับเซิร์ฟเวอร์อยู่ใน sky-chain.js · กติกาด่านอยู่ใน lounge-parkour.js
import * as THREE from 'three';
import { skyLand } from './sky-land.js';
import { metalMaterial } from './sky-kit.js';

const LINKS = 46;
const ANKLE = 0.13, HAND = 1.18; // คนห้อยจับโซ่ด้วยมือเหนือหัว คนยืนผูกที่ข้อเท้า

const button = (text, run, className = '') => {
  const b = Object.assign(document.createElement('button'), { type: 'button', textContent: text, className });
  b.onclick = run;
  return b;
};

export function createDuoView({ container, parkour, mates, onNotice }) {
  const { link, panel } = parkour;
  const card = document.createElement('section');
  card.className = 'chain-card';
  card.setAttribute('role', 'group');
  card.setAttribute('aria-live', 'polite');
  card.hidden = true;
  container.append(card);
  let timer = 0, waiting = null, asker = null;

  function close() {
    clearTimeout(timer);
    card.hidden = true;
    card.replaceChildren();
    waiting = asker = null;
  }
  function show(text, buttons, ms, onTimeout = close) {
    clearTimeout(timer);
    const line = document.createElement('p');
    line.textContent = text;
    card.replaceChildren(line, ...buttons);
    card.hidden = false;
    if (ms) timer = setTimeout(onTimeout, ms);
  }
  function invite({ id, name }) {
    waiting = id;
    show('รอ ' + name + ' ตอบรับ…', [button('ยกเลิก', () => { link.cancel(); close(); }, 'is-quiet')]);
    link.invite(id, (res) => {
      if (waiting !== id) return;
      if (res?.ok) {
        timer = setTimeout(() => { link.cancel(); close(); onNotice(name + ' ยังไม่ตอบ ลองชวนใหม่ได้'); }, res.ms);
        return;
      }
      close();
      onNotice(res?.error ?? 'ชวนไม่ได้ ลองใหม่อีกครั้ง');
    });
  }
  function choose() {
    const all = mates();
    if (!all.length) return onNotice('ยังไม่มีเพื่อนในห้อง ส่งลิงก์ห้องให้เพื่อนก่อน แล้วค่อยผูกโซ่ขึ้นด่าน');
    if (all.length === 1) return invite(all[0]);
    return show('ผูกโซ่กับใคร', [...all.map((one) => button(one.name, () => invite(one))), button('ปิด', close, 'is-quiet')]);
  }
  const ask = button('ชวนเพื่อนผูกโซ่', choose, 'parkour-duo');
  panel.lastElementChild.before(ask);

  link.on.invited = ({ from, name, ms }) => {
    if (!parkour.canJoin() || asker || waiting) return link.answer(from, false, true);
    asker = from;
    onNotice(name + ' ชวนผูกโซ่ขึ้นด่านบนเมฆ');
    return show(name + ' ชวนผูกโซ่ขึ้นด่านบนเมฆ คนหนึ่งตกจะดึงอีกคนไปด้วย', [
      button('ไปด้วยกัน', () => { link.answer(from, true); close(); }),
      button('ไว้ก่อน', () => { link.answer(from, false); close(); }, 'is-quiet'),
    ], ms);
  };
  link.on.cancelled = ({ from }) => { if (asker === from) close(); };
  link.on.declined = ({ name, busy }) => {
    if (!waiting) return;
    close();
    onNotice(busy ? name + ' ยังไม่ว่าง หรืออยู่คนละหน้าจอ' : name + ' ขอไว้ก่อน');
  };
  const { start } = link.on;
  link.on.start = (mate) => { close(); start(mate); };
}

// โซ่เหล็ก: ข้อสลับแนวตั้งแนวนอนเหมือนโซ่จริง หย่อนตามความยาวที่เหลือ และพาดบนแท่นได้
export function buildChain(scene, env) {
  const geo = new THREE.TorusGeometry(0.066, 0.026, 7, 14).scale(1.6, 1, 1);
  const steel = env ? metalMaterial(env) : new THREE.MeshLambertMaterial();
  if (env) Object.assign(steel, { metalness: 0.55, roughness: 0.42, envMapIntensity: 0.7 }); // เงาจัดจะกลืนกับเมฆม่วงข้างหลัง
  const mesh = new THREE.InstancedMesh(geo, steel, LINKS);
  const cuffs = new THREE.InstancedMesh(new THREE.TorusGeometry(0.15, 0.04, 8, 18), steel, 2);
  for (const one of [mesh, cuffs]) {
    one.frustumCulled = false;
    one.castShadow = false;
    scene.add(one);
  }
  const dummy = new THREE.Object3D(), points = Array.from({ length: LINKS + 1 }, () => new THREE.Vector3());
  const calm = new THREE.Color(0x5d6472), tight = new THREE.Color(0xd2653a), color = new THREE.Color(), along = new THREE.Vector3(1, 0, 0), dir = new THREE.Vector3(), roll = new THREE.Quaternion();
  const ends = [{ lift: ANKLE }, { lift: ANKLE }];

  function update(a, b, { length, hanging, holding, taut }, dt, time) {
    mesh.visible = cuffs.visible = Boolean(b);
    if (!b) return;
    const ease = 1 - Math.exp(-dt * 9);
    ends[0].lift += ((hanging ? HAND : ANKLE) - ends[0].lift) * ease;
    ends[1].lift += ((holding ? HAND : ANKLE) - ends[1].lift) * ease;
    const y0 = a.y + ends[0].lift, y1 = b.y + ends[1].lift;
    const span = Math.hypot(b.x - a.x, y1 - y0, b.z - a.z), slack = Math.max(0, length - span);
    const sag = Math.min(Math.sqrt(3 * span * slack / 8), slack / 2), wave = Math.min(0.32, slack * 0.09);
    const side = Math.atan2(b.x - a.x, b.z - a.z) + Math.PI / 2;
    for (let i = 0; i <= LINKS; i += 1) {
      const t = i / LINKS, belly = 4 * t * (1 - t), curl = Math.sin(t * 15) * wave * Math.min(1, belly * 2);
      const x = a.x + (b.x - a.x) * t + Math.sin(side) * curl, z = a.z + (b.z - a.z) * t + Math.cos(side) * curl;
      const y = y0 + (y1 - y0) * t - sag * belly + (taut ? Math.sin(time * 38 + t * 30) * 0.012 * belly : 0);
      const ground = skyLand.supportAt(x, z, y) + 0.035;
      points[i].set(x, ground - y < sag + 0.3 ? Math.max(y, ground) : y, z);
    }
    for (let i = 0; i < LINKS; i += 1) {
      dir.subVectors(points[i + 1], points[i]);
      const len = dir.length() || 1e-3;
      dummy.position.addVectors(points[i], points[i + 1]).multiplyScalar(0.5);
      dummy.quaternion.setFromUnitVectors(along, dir.divideScalar(len)).multiply(roll.setFromAxisAngle(along, i % 2 ? Math.PI / 2 : 0));
      dummy.scale.set(Math.min(1.25, Math.max(0.8, len / 0.13)), 1, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    steel.color.copy(color.copy(calm).lerp(tight, taut ? 0.75 : 0));
    [[a, ends[0].lift], [b, ends[1].lift]].forEach(([p, lift], i) => {
      dummy.position.set(p.x, p.y + lift, p.z);
      dummy.rotation.set(Math.PI / 2, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      cuffs.setMatrixAt(i, dummy.matrix);
    });
    cuffs.instanceMatrix.needsUpdate = true;
  }
  update(null, null, {}, 0, 0);
  return { update };
}
