// กันอาวุธทะลุหัวและอกของคนถือ: ท่าวางไว้ให้มือ แต่ใบอาวุธยาวกว่ามือและหัวโต
// ตรวจหลังวางท่าทุกเฟรม ถ้ากำลังจะเข้าเนื้อก็ดันจุดจับออก ใช้ได้กับทุกท่ารวมช่วงผสมระหว่างท่า
import * as T from 'three';
import { P } from './lounge-motion-pose.js';

// ลูกกลมแทนร่าง อยู่กับกระดูก (หน่วยของโมเดล) · จุดกลาง, รัศมี
const ZONES = [
  { bone: 'head', at: new T.Vector3(0, .385, .01), r: .372 },
  { bone: 'head', at: new T.Vector3(0, .23, .06), r: .305 },
  { bone: 'chest', at: new T.Vector3(0, .06, .01), r: .175 },
];
const PASSES = 4, LIMIT = .42; // ดันได้ไม่เกินช่วงแขน
const GRIP = .13; // ช่วงกำมือ ไม่นับ

// จุดตัวแทนของอาวุธ: แบ่งตามความยาวเป็นช่วง เก็บจุดที่ยื่นไปแต่ละทิศ
export function weaponProbe(geometry, scale) {
  const { position } = geometry.attributes, bins = new Map(), v = new T.Vector3();
  for (let i = 0; i < position.count; i += 1) {
    v.fromBufferAttribute(position, i).multiplyScalar(scale);
    if (v.length() < GRIP) continue;
    const side = Math.round(Math.atan2(v.z, v.x) / (Math.PI / 2)), key = `${Math.round(v.y / .07)}:${(side + 4) % 4}`;
    const far = Math.hypot(v.x, v.z), old = bins.get(key);
    if (!old || far > old.far) bins.set(key, { far, p: v.clone() });
  }
  return [...bins.values()].map((b) => b.p);
}

export function createClear(bones, model) {
  const at = new T.Vector3(), away = new T.Vector3(), sum = new T.Vector3(), toModel = new T.Matrix4(), blade = new T.Matrix4(), centers = ZONES.map(() => new T.Vector3());
  const moved = { r: new T.Vector3(), l: new T.Vector3() };

  // คืนระยะที่จมลึกสุด และใส่ทิศดันออก (ถ่วงตามความลึกทุกจุด ทิศจึงไม่กลับไปมาเมื่อใบผ่านกลางหัว) ใน sum
  function depth(object, side) {
    let worst = 0;
    sum.set(0, 0, 0);
    blade.multiplyMatrices(toModel, object.matrixWorld);
    for (const p of object.userData.probe) {
      at.copy(p).applyMatrix4(blade);
      for (const [i, zone] of ZONES.entries()) {
        away.subVectors(at, centers[i]);
        const d = zone.r - away.length();
        if (d <= 0) continue;
        worst = Math.max(worst, d);
        sum.addScaledVector(away.normalize(), d);
      }
    }
    if (worst > 0) {
      sum.normalize();
      sum.x += side * .25; sum.z += .55; // ออกหน้าและออกข้างมือนั้นไว้ก่อน แขนเอื้อมถึงและไม่พาดหน้า
      sum.normalize();
    }
    return worst;
  }

  // ปรับจุดจับใน pose แล้วเรียก settle ให้วางแขนใหม่ · held = [[ของ, 'r'|'l'], ...]
  return function clear(pose, held, settle) {
    let touched = false;
    moved.r.set(0, 0, 0); moved.l.set(0, 0, 0);
    for (let pass = 0; pass < PASSES; pass += 1) {
      model.updateWorldMatrix(true, true);
      toModel.copy(model.matrixWorld).invert();
      for (const [i, zone] of ZONES.entries()) centers[i].copy(zone.at).applyMatrix4(bones[zone.bone].matrixWorld).applyMatrix4(toModel);
      let hit = false;
      for (const [object, hand] of held) {
        if (!object.visible || !object.userData.probe) continue;
        const d = depth(object, hand === 'r' ? -1 : 1), total = moved[hand];
        if (d < .004) continue;
        away.copy(total).addScaledVector(sum, d * 1.05).clampLength(0, LIMIT);
        const x = hand === 'r' ? P.Rx : P.Lx;
        pose[x] += away.x - total.x; pose[x + 1] += away.y - total.y; pose[x + 2] += away.z - total.z;
        total.copy(away);
        hit = true;
      }
      if (!hit) break;
      touched = true;
      settle();
    }
    return touched;
  };
}
