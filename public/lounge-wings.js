// ปีก 4 แบบ: 3 แบบเก็บได้จากพื้นลาน (อินทรี / มังกร / คริสตัล) + ปีกแชมป์ (ขาว-ทอง ของคนบนแท่น/อยู่คนเดียว)
// ใช้ 2 ที่: ใส่หลังตัวละคร (buildWingRig → ลูกของกระดูก chest) และวางบนพื้นให้เก็บ (buildWingPickup)
// โครงเหมือนกันทุกแบบ: แต่ละข้างมี pivot ที่ไหล่ → flat (พับแผ่นปีกให้แผ่เกือบขนานพื้น) → inner (ขยาย + สะท้อนซ้ายขวา)
// ใน inner: +x = ออกด้านข้าง · +y = ไปทางหลัง (ตอนหุบ pivot หมุนปลายปีกไปทางหลัง) — ทุกแบบปั้นตามแกนนี้
import * as THREE from 'three';
import { BACK_Z, ball, batShape, featherShape, group, lam, put, slab } from './lounge-gear.js';

const WING_SCALE = 2.0; // หัวโมเดลใหญ่ ปีกเล็กจะโดนหัวบัง (ดูจากกล้องจริง 11-29)
const FLAT_TILT = 0.75; // แกน chest ของ KayKit: ติดลบขนจะชี้ไปหน้า · 1.25 ปีกห้อยเหมือนหาง (11-29)

const sideMat = (color) => lam(color, THREE.DoubleSide);
// คริสตัลเรืองแสง: บวกแสง (additive) + bloom ของลานจับเป็นแสงฟุ้ง · ไม่เขียน depth กันชิ้นใสบังกันเองเป็นสี่เหลี่ยมดำ
const glowMat = (color, opacity) => new THREE.MeshBasicMaterial({
  color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
});

// แท่งกระดูกจาก a ไป b (ปีกมังกร)
function boneBetween(parent, [ax, ay], [bx, by], r, material) {
  const len = Math.hypot(bx - ax, by - ay);
  const mesh = put(parent, new THREE.CylinderGeometry(r * 0.7, r, len, 6), material, [(ax + bx) / 2, (ay + by) / 2, 0.012]);
  mesh.rotation.z = Math.atan2(-(bx - ax), by - ay); // ทรงกระบอกตั้งตาม +y → หมุนให้ชี้จาก a ไป b
  return mesh;
}

function shardShape(len, w) { // ผลึกเพชรยาว ปลายแหลม
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(w, len * 0.35);
  s.lineTo(w * 0.15, len);
  s.lineTo(-w * 0.55, len * 0.45);
  s.lineTo(0, 0);
  return s;
}

// ---------- ปั้นปีก 1 ข้าง (ใส่ลง inner) · คืน { shimmer?: (clock) => void } ----------
const STYLES = {
  // ปีกแชมป์: ขนขาว ปลายทอง (แบบเดิมของรอบ 27)
  champion(inner) {
    const white = sideMat(0xf4f4f4);
    const tip = sideMat(0xfeae34);
    for (let i = 0; i < 7; i += 1) {
      put(inner, slab(featherShape(1.25 - i * 0.08, 0.2)), i < 3 ? tip : white, [0.03 * i, 0, -0.008 * i], [0, 0, -(1.45 - i * 0.16)]);
    }
    for (let i = 0; i < 5; i += 1) put(inner, slab(featherShape(0.55, 0.16)), white, [0.02, 0.02, 0.02], [0, 0, -(1.35 - i * 0.2)]);
    return {};
  },
  // ปีกอินทรี: ขนน้ำตาลไล่เข้ม ปลายขนแยกเป็นนิ้ว (ขนหลักยาวห่างกัน) + ขนคลุมสีครีมที่โคน
  'wing-feather'(inner) {
    const dark = sideMat(0x5d3a1f);
    const mid = sideMat(0x8f563b);
    const light = sideMat(0xb8865b);
    const cream = sideMat(0xead4aa);
    for (let i = 0; i < 9; i += 1) {
      const len = 1.3 - i * 0.07;
      put(inner, slab(featherShape(len, 0.22)), i < 4 ? dark : mid, [0.025 * i, 0, -0.007 * i], [0, 0, -(1.5 - i * 0.13)]);
    }
    for (let i = 0; i < 6; i += 1) put(inner, slab(featherShape(0.75, 0.2)), light, [0.02, 0.015, 0.018], [0, 0, -(1.42 - i * 0.18)]);
    for (let i = 0; i < 5; i += 1) put(inner, slab(featherShape(0.4, 0.17)), cream, [0.01, 0.03, 0.03], [0, 0, -(1.3 - i * 0.2)]);
    return {};
  },
  // ปีกมังกร: พังผืดแดงเข้ม + กระดูกนิ้วสีเข้ม + เล็บที่ข้อพับ · ขอบกระดูกอยู่หน้า ขอบหยักอยู่หลัง (สะท้อนแกน y)
  'wing-dragon'(inner) {
    const mem = group(inner, [0.02, 0, 0], [0, 0, 0.12]);
    mem.scale.set(1.45, -1.45, 1.45);
    put(mem, slab(batShape(), 0.012, 0.006), sideMat(0x9e2835));
    const boneMat = lam(0x3e2731);
    const elbow = [0.35, 0.42];
    boneBetween(mem, [0, 0], elbow, 0.03, boneMat);
    boneBetween(mem, elbow, [0.95, 0.5], 0.024, boneMat);
    for (const tip of [[0.86, -0.05], [0.58, -0.22], [0.28, -0.3]]) boneBetween(mem, elbow, tip, 0.016, boneMat);
    const claw = put(mem, new THREE.ConeGeometry(0.035, 0.12, 6), lam(0xead4aa), [elbow[0], elbow[1] + 0.06, 0.012]);
    claw.rotation.z = -0.3;
    return {};
  },
  // ปีกคริสตัล: ผลึกฟ้าเรืองแสงเรียงเป็นพัด + ผลึกขาวเล็กด้านใน + ดวงไฟลอยที่ปลาย · กะพริบช้าๆ
  'wing-crystal'(inner) {
    const mats = [];
    for (let i = 0; i < 6; i += 1) {
      const m = glowMat(i % 2 ? 0x2ce8f5 : 0x5ab8ff, 0.7);
      mats.push(m);
      put(inner, slab(shardShape(1.2 - i * 0.1, 0.16), 0.01, 0), m, [0.03 * i, 0, -0.006 * i], [0, 0, -(1.45 - i * 0.17)]).castShadow = false;
    }
    const core = glowMat(0xc8fbff, 0.8);
    mats.push(core);
    for (let i = 0; i < 4; i += 1) put(inner, slab(shardShape(0.5, 0.12), 0.01, 0), core, [0.02, 0.02, 0.02], [0, 0, -(1.3 - i * 0.22)]).castShadow = false;
    const orbs = [0, 1, 2].map((i) => {
      const a = 1.45 - i * 0.34;
      const orb = put(inner, ball(0.045), glowMat(0xffffff, 0.9), [Math.sin(a) * (1.25 - i * 0.12), Math.cos(a) * (1.25 - i * 0.12), 0]);
      orb.castShadow = false;
      return { orb, base: orb.position.clone(), phase: i * 2.1 };
    });
    return {
      shimmer(clock) {
        mats.forEach((m, i) => { m.opacity = 0.55 + 0.25 * Math.sin(clock * 2.6 + i * 0.9); });
        for (const { orb, base, phase } of orbs) orb.position.set(base.x, base.y, base.z + Math.sin(clock * 3 + phase) * 0.06);
      },
    };
  },
};

export const WING_RIG_KINDS = Object.keys(STYLES);

// ---------- ปีกบนหลัง ----------
// update(k, clock, { lean, flap, worn }):
//   k 0 = หุบแนบหลัง · 1 = กางสุด · flap 0..1 = แรงกระพือ (บิน) · worn = ใส่ไว้ (เก็บจากพื้น) → หุบแล้วยังโชว์บนหลัง
export function buildWingRig(kind) {
  const style = STYLES[kind] ?? STYLES.champion;
  const g = new THREE.Group();
  const shimmers = [];
  const sides = [-1, 1].map((side) => {
    const pivot = group(g, [side * 0.12, 0.15, BACK_Z - 0.05]);
    const flat = group(pivot, [], [FLAT_TILT, 0, 0]);
    const inner = group(flat);
    inner.scale.set(side * WING_SCALE, WING_SCALE, WING_SCALE); // ข้างซ้ายใช้รูปเดียวกันกลับด้าน
    const { shimmer } = style(inner);
    if (shimmer) shimmers.push(shimmer);
    return { pivot, flat, side };
  });
  g.visible = false;
  const update = (k, clock, { lean = 0, flap = 0, worn = false } = {}) => {
    g.visible = worn || k > 0.02;
    if (!g.visible) return;
    const soar = Math.sin(clock * 1.8) * 0.07 * k; // ร่อน: โยกขึ้นลงช้าๆ
    const beat = Math.sin(clock * 9) * 0.5 * flap; // บิน: กระพือเร็ว
    for (const { pivot, flat, side } of sides) {
      pivot.rotation.y = side * 1.3 * (1 - k); // หุบ = ปลายปีกพับไปทางหลังแนบตัว
      pivot.rotation.z = side * (soar + beat + lean * 0.3 * k);
      // ใส่ไว้เฉยๆ (หุบ) ให้เห็นโผล่พ้นตัวหน่อย ไม่งั้นโดนลำตัวบังมิดจนไม่รู้ว่าเก็บปีกแล้ว (ดูในเบราว์เซอร์ 11-29)
      const folded = worn ? 0.55 : 0.35;
      flat.scale.setScalar(folded + (1 - folded) * k);
    }
    for (const shimmer of shimmers) shimmer(clock);
  };
  return { group: g, update, kind };
}

// ---------- ปีกวางบนพื้นให้เก็บ (ตั้งเป็นรูปตัว V เหมือนผีเสื้อเกาะ) ----------
// ไม่พับแผ่นลง → +y ของปีกกลายเป็นด้านบน · มีลูกแก้วทองตรงกลางเป็นจุดสังเกต · userData.flap ให้ animateItem ขยับ
const PICKUP_SCALE = 0.3;
export function buildWingPickup(kind) {
  const style = STYLES[kind] ?? STYLES.champion;
  const g = new THREE.Group();
  const shimmers = [];
  const sides = [-1, 1].map((side) => {
    const hinge = group(g, [side * 0.03, -0.12, 0]);
    const inner = group(hinge);
    inner.scale.set(side * PICKUP_SCALE, PICKUP_SCALE, PICKUP_SCALE);
    const { shimmer } = style(inner);
    if (shimmer) shimmers.push(shimmer);
    return { hinge, side };
  });
  put(g, ball(0.07), new THREE.MeshBasicMaterial({ color: 0xfee761 }), [0, -0.12, 0]);
  g.userData.upright = true;
  g.userData.flap = (t) => {
    const a = Math.sin(t * 3) * 0.35;
    for (const { hinge, side } of sides) hinge.rotation.y = side * a;
    for (const shimmer of shimmers) shimmer(t);
  };
  return g;
}
