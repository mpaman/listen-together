// ปีนบันได: มือและเท้าเกาะซี่จริง คำนวณจากความสูงที่อยู่ ไม่ใช่เล่นคลิป หยุดกลางทางก็ค้างอยู่กับซี่ ลงก็ย้อนกลับเอง
import { P, clamp, makePose, poseOf, smooth } from './lounge-motion-pose.js';

const UNIT = 1 / .72; // เมตร → หน่วยก่อนย่อโมเดล
const HOLD = .62; // ช่วงที่เกาะนิ่ง ที่เหลือเอื้อมไปซี่ถัดไป (ข้ามทีละสองซี่ สองข้างสลับกัน)
const REACH = 1.06, STEP = .36; // ความสูงสุดของมือและเท้าเหนือจุดยืน (เมตร)
const base = poseOf({ pz: -.24, cpitch: .10, hpitch: -.16, lyaw: .10, ryaw: -.10, elbowR: .55, elbowL: .55, knee: .35 });
const out = makePose();

// ความสูงของมือหรือเท้าเหนือจุดยืน และยกพ้นซี่แค่ไหน
function grip(up, gap, top, half) {
  const turn = (up + top) / (2 * gap) + half / 2, u = turn - Math.floor(turn);
  if (u < HOLD) return { y: top - u * 2 * gap, off: 0 };
  const t = (u - HOLD) / (1 - HOLD), low = top - HOLD * 2 * gap;
  return { y: low + (top - low) * smooth(t), off: Math.sin(Math.PI * t) };
}

// up = สูงจากตีนบันได (เมตร) · gap = ระยะห่างซี่ · slope = สูงต่อระยะราบ
export function climbPose({ up, gap, slope }) {
  out.set(base);
  const plane = (y) => y / slope * UNIT;
  for (const [hand, foot, side] of [[P.Rx, P.rx, -1], [P.Lx, P.lx, 1]]) {
    const h = grip(up, gap, REACH, side > 0 ? 1 : 0), f = grip(up, gap, STEP, side > 0 ? 0 : 1); // มือขวาไปพร้อมเท้าซ้าย
    out[hand] = .27 * side; out[hand + 1] = h.y * UNIT; out[hand + 2] = plane(h.y) - .05 - .10 * h.off;
    out[hand + 3] = -side; out[hand + 4] = 0; out[hand + 5] = 0;
    out[hand + 6] = 0; out[hand + 7] = .5; out[hand + 8] = .85;
    out[foot] = .13 * side; out[foot + 1] = f.y * UNIT; out[foot + 2] = plane(f.y) - .15 - .12 * f.off; out[foot + 3] = .12 + .3 * f.off;
  }
  const sway = clamp((out[P.Ly] - out[P.Ry]) / .6, -1, 1);
  out[P.px] = .035 * sway; out[P.proll] = .06 * sway; out[P.croll] = -.05 * sway; out[P.cyaw] = .10 * sway;
  return out;
}
