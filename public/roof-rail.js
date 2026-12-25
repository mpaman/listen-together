// ทางรถไฟฟ้าหลังตึก: ทางยกระดับ รางสองเส้น เสา สถานี และขบวนรถที่มองเข้าไปเห็นที่นั่ง
import * as THREE from 'three';
import { createRoofKit } from './roof-kit.js';

const RAIL = { y: -4.4, z: -26 };
const CAR = 9.4, CARS = 4, LAP = 300;

function viaduct(k) {
  const { box, cyl, mat } = k, concrete = mat(0xe2ddd2, 'concrete'), steel = mat(0x6d6a66, 'metal'), dark = mat(0x35373a);
  box(400, 0.7, 5.6, concrete, 0, RAIL.y - 0.1, RAIL.z);
  for (const s of [-1, 1]) {
    box(400, 0.95, 0.22, concrete, 0, RAIL.y + 0.55, RAIL.z + s * 2.75);
    box(400, 0.1, 0.36, concrete, 0, RAIL.y + 1.04, RAIL.z + s * 2.75);
    for (const r of [-0.62, 0.62]) box(400, 0.14, 0.09, steel, 0, RAIL.y + 0.42, RAIL.z + s * 1.3 + r, { round: 0.005 });
    box(400, 0.12, 0.2, dark, 0, RAIL.y + 0.62, RAIL.z + s * 0.28);
  }
  for (let i = 0; i < 220; i += 1) box(0.24, 0.1, 5, dark, -88 + i * 0.8, RAIL.y + 0.3, RAIL.z, { round: 0.005 });
  for (let i = 0; i < 17; i += 1) {
    const x = -171 + i * 22;
    cyl(0.85, 0.95, 12.6, concrete, x, RAIL.y - 7.2, RAIL.z, 20);
    box(2, 0.9, 5.2, concrete, x, RAIL.y - 0.85, RAIL.z, { round: 0.12 });
    box(1.8, 0.8, 3.4, concrete, x, RAIL.y - 1.5, RAIL.z, { round: 0.12 });
  }
  // สถานีอยู่เยื้องไปทางขวา มองเห็นจากมุมดาดฟ้า
  const glowTube = k.glow(0xffe3b5, 0.35, 2.6, 0xf4efe6), roof = mat(0xdfe5e6, 'metal'), sx = 62;
  for (const s of [-1, 1]) {
    box(40, 0.5, 3.2, concrete, sx, RAIL.y + 1.1, RAIL.z + s * 4.5);
    box(40, 1.2, 0.08, mat(0x9fb7bd, '', { roughness: 0.15 }), sx, RAIL.y + 2, RAIL.z + s * 6);
    box(41, 0.14, 4.4, roof, sx, RAIL.y + 5.3, RAIL.z + s * 3.6, { rx: s * -0.16 });
    for (let i = 0; i < 6; i += 1) cyl(0.09, 0.09, 4.2, steel, sx - 18 + i * 7.2, RAIL.y + 3.2, RAIL.z + s * 5.2, 10);
    box(36, 0.07, 0.14, glowTube, sx, RAIL.y + 4.75, RAIL.z + s * 4.2);
  }
}

function buildTrain(root, env, side) {
  const train = new THREE.Group(), k = createRoofKit(train, env);
  const { box, cyl, mat, glow } = k, body = mat(0xf0eeea, '', { roughness: 0.32, metalness: 0.1 }), blue = mat(side > 0 ? 0x1f4f86 : 0x2f7d62, '', { roughness: 0.35 }), red = mat(0xc8442f, '', { roughness: 0.4 });
  const glass = mat(0x10171c, '', { roughness: 0.06, metalness: 0.2 }), inside = glow(0xffe0b0, 0.12, 1.5, 0x8b949a), dark = mat(0x26282b), steel = mat(0x9a9c9e, 'metal'), seat = mat(0x2d5f8f);
  const HW = 1.18;
  for (let i = 0; i < CARS; i += 1) {
    const x = i * CAR, end = i === 0 ? -1 : i === CARS - 1 ? 1 : 0;
    box(CAR - 0.35, 0.86, HW * 2, body, x, -0.55, 0, { round: 0.06 });
    box(CAR - 0.35, 0.4, HW * 2, body, x, 1.02, 0, { round: 0.14 });
    box(CAR - 0.4, 0.17, HW * 2 + 0.02, blue, x, -0.32, 0, { round: 0.01 });
    box(CAR - 0.4, 0.06, HW * 2 + 0.025, red, x, -0.48, 0, { round: 0.01 });
    box(CAR - 0.5, 0.06, HW * 2 - 0.1, inside, x, 0.84, 0);
    box(CAR - 0.5, 0.05, HW * 2 - 0.1, dark, x, -0.1, 0);
    // เสาระหว่างหน้าต่าง กับช่องกระจกที่มองทะลุเข้าไปได้
    for (let n = 0; n <= 8; n += 1) for (const s of [-1, 1]) box(n % 4 === 2 ? 0.1 : 0.16, 1, 0.06, body, x - CAR / 2 + 0.25 + n * (CAR - 0.5) / 8, 0.38, s * (HW - 0.03), { round: 0.01 });
    for (const dx of [-2.35, 2.35]) for (const s of [-1, 1]) {
      box(1.24, 1.62, 0.03, mat(0xdcdad4, '', { roughness: 0.3 }), x + dx, 0.05, s * (HW + 0.005), { round: 0.02 });
      for (const q of [-0.3, 0.3]) box(0.44, 0.86, 0.04, glass, x + dx + q, 0.3, s * (HW + 0.012), { round: 0.05 });
      box(0.03, 1.6, 0.045, dark, x + dx, 0.05, s * (HW + 0.012), { round: 0.005 });
    }
    for (const s of [-1, 1]) box(2.6, 0.34, 0.4, seat, x, 0.1, s * 0.85, { round: 0.06 });
    for (const q of [-3, -1.2, 1.2, 3]) cyl(0.02, 0.02, 0.95, steel, x + q, 0.36, 0, 6);
    for (const q of [-2.4, 1.6]) box(2.1, 0.24, 1.5, mat(0xc4c6c6, 'metal'), x + q, 1.31, 0, { round: 0.05 });
    for (const q of [-2.9, 2.9]) {
      box(1.9, 0.3, 1.7, dark, x + q, -1.14, 0);
      for (const w of [-0.6, 0.6]) for (const s of [-1, 1]) cyl(0.32, 0.32, 0.12, steel, x + q + w, -1.24, s * 0.68, 18, Math.PI / 2);
    }
    if (i) box(0.5, 1.7, 1.6, dark, x - CAR / 2, 0.1, 0);
    if (end) { // หัวรถโค้งลาด กระจกหน้ากว้าง ไฟหน้า และป้ายปลายทาง
      const fx = x + end * (CAR / 2 - 0.16);
      box(0.7, 1.3, HW * 2 - 0.04, body, fx, -0.35, 0, { round: 0.28 });
      box(0.5, 1.2, HW * 2 - 0.16, glass, fx + end * 0.02, 0.52, 0, { rz: end * 0.2, round: 0.2 });
      box(0.06, 0.16, 1.1, glow(0xffa63d, 0.7, 2), fx + end * 0.24, 1.0, 0);
      for (const s of [-1, 1]) box(0.08, 0.14, 0.42, glow(end > 0 ? 0xfff2d0 : 0xff3a24, 0.5, 3.6), fx + end * 0.33, -0.36, s * 0.72);
    }
  }
  k.finish();
  train.position.set(0, RAIL.y + 1.95, RAIL.z + side * 1.3);
  train.userData.live = true;
  root.add(train);
  return { train, k, side };
}

export function buildRail(root, k, env) {
  viaduct(k);
  const trains = [buildTrain(root, env, 1), buildTrain(root, env, -1)];
  return (time, night) => {
    for (const { train, k: kit, side } of trains) {
      kit.light(night, time);
      const at = (time * (side > 0 ? 7 : 6) + (side > 0 ? 95 : 190)) % LAP - LAP / 2;
      train.position.x = side * at - CAR * 1.5;
    }
  };
}
