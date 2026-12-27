// กระโปรงสี่ฝั่ง (หน้า/หลัง ซ้าย/ขวา) ฝั่งละสองท่อน หมุนให้อยู่นอกขาเสมอ
// ถ้าผูกผ้ากับหน้าแข้งตรง ๆ ผ้าจะกลับด้านและฉีกตอนเตะขาไปหลัง
import * as T from 'three';
import { THIGH, mix } from './lounge-motion-pose.js';

const HIP = .519, KNEE = HIP - .2271 * THIGH;
const PANELS = [['fl', 1, 1], ['fr', -1, 1], ['bl', 1, -1], ['br', -1, -1]]; // ชื่อ ข้าง หน้า/หลัง
// จุดหมุนอยู่ระดับสะโพกและเข่าจริง ผ้าจึงห่างจากขาเท่าเดิมทุกมุม
export const SKIRT = Object.fromEntries([
  ...PANELS.map(([n, s]) => [`skirt${n}`, ['hips', .12 * s, HIP, 0]]),
  ...PANELS.map(([n, s]) => [`hem${n}`, [`skirt${n}`, .15 * s, KNEE, 0]]),
]);
const MAX_LIFT = 1.05; // ชายหลังยกตามหน้าแข้งได้เท่านี้ เกินนี้ดูเหมือนโดนลมพัด
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// มุมแผงบนเทียบสะโพก มุมชายเทียบแผงบน และความลึกผ้าในท่าพัก
// แผงหลังถูกทับกับเบาะ ส่วนแผงหน้าต้องเผื่อเข่ากับปลายรองเท้า
const DRAPE = {
  floor:   { front: [-1.51, 1.37, .85], back: [-1.51, 0, .46] },
  chair:   { front: [-1.42, 1.52, .76], back: [-1.22, 1.34, 1] },
  bench:   { front: [-1.52, 1.64, .84], back: [-1.18, 1.36, 1] },
  sofa:    { front: [-1.59, .76, .84], back: [-1.55, .09, .48] },
  beanbag: { front: [-1.42, .79, .83], back: [-1.40, .12, .46] },
  hammock: { front: [-.92, .82, .87], back: [-.86, .12, .48] },
  lie:     { front: [-.12, .38, .86], back: [-.10, 0, .43] },
};

export function createSkirt(bones) {
  const dir = new T.Vector3(), knee = new T.Quaternion();
  const state = PANELS.map(() => ({ top: 0, low: 0, side: 0, thin: 1 }));
  // มุมก้มของขา: ลบ = ยกไปหน้า · ใช้ความยาวรวมของอีกสองแกน ค่าจึงไม่กระโดดตอนขากางเกือบราบ
  const read = (q) => { dir.set(0, -1, 0).applyQuaternion(q); return { pitch: Math.atan2(-dir.z, Math.hypot(dir.x, dir.y)), roll: Math.atan2(dir.x, Math.hypot(dir.y, dir.z)) }; };
  const legs = () => ['l', 'r'].map((s) => {
    const thigh = bones[`upperleg${s}`].quaternion;
    return { thigh: read(thigh), shin: read(knee.copy(thigh).multiply(bones[`lowerleg${s}`].quaternion)) };
  });
  return function swing(dt, { speed = 0, air = null, time = 0, seat, sitK = 0, lieK = 0 } = {}) {
    const [left, right] = legs();
    const drape = DRAPE[seat] ?? DRAPE.chair;
    const lap = sitK + (1 - sitK) * lieK;
    // เก็บชายผ้าชั่วคราวตอนย่อตัว ก่อนที่แผงหลังจะราบถึงพื้น
    const floor = seat === 'floor' ? sitK : 0;
    const ground = mix(floor, 1, lieK);
    const gather = 6.75 * ground * ground * (1 - ground);
    const follow = 1 - Math.exp(-(26 + 90 * ground) * Math.min(dt, .05));
    PANELS.forEach(([name, side, face], i) => {
      const own = side > 0 ? left : right, other = side > 0 ? right : left, s = state[i];
      const out = face > 0 ? Math.min : Math.max;
      const puff = -face * ((air === null ? 0 : .16 * Math.max(0, -air)) + .012 * Math.sin(time * 2.1 + i));
      // แผงหนึ่งตามขาข้างตัวเองเต็มที่ และตามอีกข้างครึ่งหนึ่ง ผ้ากลางจึงตึงต่อกัน
      const free = out(0, own.thigh.pitch, other.thigh.pitch * .5) + puff;
      const hang = face > 0 ? Math.min(0, own.shin.pitch) : clamp(own.shin.pitch, 0, MAX_LIFT) + .05 * Math.min(speed, 2);
      const section = face > 0 ? 'front' : 'back';
      const onSeat = drape[section], lying = DRAPE.lie[section];
      const top = mix(mix(free, onSeat[0], sitK), lying[0], lieK);
      const low = mix(mix(hang - free, onSeat[1], sitK), lying[1], lieK);
      const depth = mix(mix(1, onSeat[2], sitK), lying[2], lieK);
      s.top += (top - s.top) * follow;
      s.low += (low - s.low) * follow;
      s.thin += (depth - s.thin) * follow;
      s.side += (clamp(own.thigh.roll * side, 0, 1.2) * (1 - lap) * side - s.side) * follow;
      const panel = bones[`skirt${name}`];
      panel.rotation.set(s.top, 0, s.side);
      const back = face < 0;
      panel.scale.set(1, 1 - (back ? .46 : .085) * gather, s.thin * (back ? 1 - .44 * gather : 1));
      bones[`hem${name}`].rotation.set(s.low, 0, 0);
    });
  };
}
