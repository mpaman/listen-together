// กระโปรงสี่ฝั่ง (หน้า/หลัง ซ้าย/ขวา) ฝั่งละสองท่อน หมุนให้อยู่นอกขาเสมอ
// ถ้าผูกผ้ากับหน้าแข้งตรง ๆ ผ้าจะกลับด้านและฉีกตอนเตะขาไปหลัง
import * as T from 'three';
import { THIGH } from './lounge-motion-pose.js';

const HIP = .519, KNEE = HIP - .2271 * THIGH;
const PANELS = [['fl', 1, 1], ['fr', -1, 1], ['bl', 1, -1], ['br', -1, -1]]; // ชื่อ ข้าง หน้า/หลัง
// จุดหมุนอยู่ระดับสะโพกและเข่าจริง ผ้าจึงห่างจากขาเท่าเดิมทุกมุม
export const SKIRT = Object.fromEntries([
  ...PANELS.map(([n, s]) => [`skirt${n}`, ['hips', .12 * s, HIP, 0]]),
  ...PANELS.map(([n, s]) => [`hem${n}`, [`skirt${n}`, .15 * s, KNEE, 0]]),
]);
const MAX_LIFT = 1.05; // ชายหลังยกตามหน้าแข้งได้เท่านี้ เกินนี้ดูเหมือนโดนลมพัด
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function createSkirt(bones) {
  const dir = new T.Vector3(), knee = new T.Quaternion();
  const state = PANELS.map(() => ({ top: 0, low: 0, side: 0 }));
  // มุมก้มของขา: ลบ = ยกไปหน้า · ใช้ความยาวรวมของอีกสองแกน ค่าจึงไม่กระโดดตอนขากางเกือบราบ
  const read = (q) => { dir.set(0, -1, 0).applyQuaternion(q); return { pitch: Math.atan2(-dir.z, Math.hypot(dir.x, dir.y)), roll: Math.atan2(dir.x, Math.hypot(dir.y, dir.z)) }; };
  const legs = () => ['l', 'r'].map((s) => {
    const thigh = bones[`upperleg${s}`].quaternion;
    return { thigh: read(thigh), shin: read(knee.copy(thigh).multiply(bones[`lowerleg${s}`].quaternion)) };
  });
  return function swing(dt, { speed = 0, air = null, time = 0 } = {}) {
    const [left, right] = legs(), follow = 1 - Math.exp(-26 * Math.min(dt, .05));
    PANELS.forEach(([name, side, face], i) => {
      const own = side > 0 ? left : right, other = side > 0 ? right : left, s = state[i];
      const out = face > 0 ? Math.min : Math.max;
      const puff = -face * ((air === null ? 0 : .16 * Math.max(0, -air)) + .012 * Math.sin(time * 2.1 + i));
      // แผงหนึ่งตามขาข้างตัวเองเต็มที่ และตามอีกข้างครึ่งหนึ่ง ผ้ากลางจึงตึงต่อกัน
      const top = out(0, own.thigh.pitch, other.thigh.pitch * .5) + puff;
      const hang = face > 0 ? Math.min(0, own.shin.pitch) : clamp(own.shin.pitch, 0, MAX_LIFT) + .05 * Math.min(speed, 2);
      s.top += (top - s.top) * follow;
      s.low += (hang - top - s.low) * follow;
      s.side += (clamp(own.thigh.roll * side, 0, 1.2) * side - s.side) * follow;
      bones[`skirt${name}`].rotation.set(s.top, 0, s.side);
      bones[`hem${name}`].rotation.set(s.low, 0, 0);
    });
  };
}
