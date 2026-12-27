// ปีกแต่ละแบบ: ทรง สี แสง และมุมพับกางของแต่ละแบบอยู่ที่นี่ที่เดียว เพิ่มปีกใหม่ = เพิ่มหนึ่งก้อนใน FORMS
import { lunaria, phoenix } from './lounge-wing-fantasy.js';
import { mix } from './lounge-motion-pose.js';
import { wingAngles } from './lounge-motion-wing.js';
import { buildWing } from './lounge-wing-feather.js';

const both = (draw) => { for (const face of [1, -1]) draw(face); };

// เข็มกลัดทองรูปดวงอาทิตย์ที่ข้อปีก
function sunburst(w, [x, y, z], size = 1) {
  both((face) => {
    const at = z + face * .115;
    w.ring('trim', [x, y, at], .074 * size, .014);
    w.facet('gleam', [x, y, at + face * .014], [.040 * size, .058 * size, .026]);
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6, r = (i % 2 ? .125 : .185) * size;
      w.plume('trim', [x + Math.cos(a) * .074 * size, y + Math.sin(a) * .074 * size, at], [x + Math.cos(a) * r, y + Math.sin(a) * r, at], .014 * size, .010, 0);
    }
  });
}
// ผลึกดาวเรียงตามสันปีก ใหญ่สุดที่ข้อปีก
function crystals(w, on, sizes) {
  sizes.forEach((size, i) => {
    const [x, y, z] = on((i + .6) / sizes.length);
    both((face) => w.facet('gleam', [x, y + .01, z + face * .11], [.030 * size, .066 * size, .024 * size]));
  });
}

export const FORMS = {
  phoenix, lunaria,
  // นางฟ้าสี่ปีก: ซุ้มปีกสูง ขนขาวซ้อนหกชั้น แกนทอง ปลายลายจุด
  seraph: {
    colors: { cloth: 0xfffcf6, shell: 0xfaf5ec, trim: 0xd9a03c, gleam: 0xffe3a3, dark: 0x8a5520, leafVein: 0xfdf0d2 },
    feather: { cloth: 'angel', shell: 'down' }, light: { cloth: [.10, .20, .10], shell: [.02, .12, .06] }, lift: .46,
    metal: .62, gloss: .62, spark: [.60, 1.02, .10], halo: .34, height: 1.1, scale: [.82, 1.08], aura: 0,
    pose: { up: [.44, .22], low: [-.30, -.84], lowYaw: .42, lowFold: .55, fold: 1.06, yaw: 0 },
    upper(w) {
      const on = buildWing(w, {
        bone: [[.02, .02], [.09, .38], [.26, .76], [.54, 1.04], [.86, 1.16], [1.14, 1.14]], piping: .015,
        tips: [[1.96, 2.62], [2.30, 2.30], [2.50, 1.86], [2.55, 1.36], [2.44, .86], [2.20, .42], [1.88, .06], [1.52, -.20], [1.16, -.34], [.82, -.36], [.52, -.28], [.26, -.12]],
        long: [
          { count: 27, width: .098, bend: .17, z: .030, jag: .07 },
          { count: 21, reach: .74, width: .092, bend: .12, z: -.045 },
          { count: 20, reach: .74, width: .092, bend: .10, z: .085, role: 'shell' },
        ],
        scales: [
          { count: 19, from: .34, to: .60, size: .104 }, { count: 20, from: .24, to: .47, size: .096 }, { count: 21, from: .16, to: .36, size: .088 },
          { count: 23, from: .095, to: .27, size: .078 }, { count: 25, from: .04, to: .185, size: .066 }, { count: 27, from: -.025, to: .11, size: .054 },
        ],
      });
      sunburst(w, on(.60), 1.05);
    },
    lower(w) {
      const on = buildWing(w, {
        bone: [[.02, .02], [.14, .22], [.34, .38], [.58, .46], [.80, .46]], piping: .012, arm: .038,
        tips: [[1.72, 1.02], [1.86, .72], [1.90, .38], [1.80, .04], [1.60, -.26], [1.34, -.48], [1.04, -.60], [.74, -.58], [.46, -.42], [.22, -.18]],
        long: [{ count: 19, width: .088, bend: .13, z: .02, jag: .07 }, { count: 14, reach: .72, width: .078, bend: .07, z: -.045, role: 'shell' }],
        scales: [{ count: 14, from: .26, to: .53, size: .086 }, { count: 15, from: .15, to: .38, size: .076 }, { count: 16, from: .06, to: .25, size: .064 }, { count: 18, from: -.025, to: .13, size: .050 }],
      });
      sunburst(w, on(.52), .72);
    },
  },
  // ปีกดำคู่เดียว: สันโค้งสูงหุ้มเกล็ดขน ปลายเรียวแหลมทอดยาวเหมือนเคียว
  raven: {
    colors: { cloth: 0x1b1e28, shell: 0x252935, trim: 0x5b6477, gleam: 0xa3b4f2, dark: 0x0a0b11, leafVein: 0x0f1118 },
    feather: { cloth: 'blade', shell: 'scale' }, light: { cloth: [0, .08, .20], shell: [0, .05, .24] },
    metal: .35, gloss: .42, spark: [.70, 1.1, .05], halo: 0, height: 1.2, scale: [.92, 1.12], aura: 1,
    pose: { up: [.36, .02], fold: 1.56, yaw: -.30 },
    upper(w) {
      buildWing(w, {
        bone: [[.02, .02], [.16, .16], [.32, .46], [.48, .86], [.70, 1.18], [.96, 1.32], [1.18, 1.27]], arm: .060, crowd: 1.1,
        tips: [[2.42, 2.12], [2.70, 1.72], [2.80, 1.22], [2.76, .70], [2.58, .18], [2.30, -.30], [1.92, -.64], [1.54, -.74], [1.18, -.60], [.86, -.36], [.58, -.12], [.32, .04]],
        long: [
          { count: 24, width: .118, bend: .24, z: .030, jag: .10 },
          { count: 20, reach: .74, width: .108, bend: .17, z: -.045 },
          { count: 20, reach: .70, width: .108, bend: .17, z: .085 },
        ],
        scales: [
          { count: 20, from: .26, to: .60, size: .088, bend: .04 }, { count: 23, from: .18, to: .46, size: .078, bend: .03 }, { count: 26, from: .11, to: .34, size: .068 },
          { count: 29, from: .055, to: .24, size: .058 }, { count: 32, from: .01, to: .16, size: .049 }, { count: 34, from: -.035, to: .085, size: .041 },
        ],
      });
    },
  },
  // หงส์แสงเหนือ: ปีกบนชูเป็นเปลวไล่สีครามถึงชมพู ปีกล่างเป็นขนหางยาวมีดวงตาเรืองแสง
  aurora: {
    colors: { cloth: 0x3f55d8, shell: 0x5b6cf0, trim: 0xf0d9a0, gleam: 0x86f4ff, dark: 0x1a1660, leafVein: 0xff7fd6 },
    feather: { cloth: 'flame', shell: 'scale', leafVein: 'tail' }, light: { cloth: [.42, .75, .25], shell: [.10, .55, .22], leafVein: [.10, .60, .15] },
    metal: .55, gloss: .45, spark: [.34, .98, .10], halo: .36, height: 1.3, scale: [.84, 1.06], aura: 2,
    pose: { up: [.20, .20], low: [-.04, -.12], lowYaw: .34, lowFold: .16, fold: .82, yaw: 0 },
    upper(w) {
      const on = buildWing(w, {
        bone: [[.02, .02], [.08, .36], [.20, .74], [.40, 1.08], [.62, 1.34], [.80, 1.56]], piping: .013, crowd: 1.05,
        tips: [[.86, 2.86], [1.22, 2.74], [1.58, 2.48], [1.90, 2.10], [2.14, 1.66], [2.26, 1.20], [2.22, .76], [2.02, .38], [1.72, .10], [1.36, -.08], [.98, -.14], [.60, -.08], [.28, .04]],
        long: [
          { count: 27, width: .098, bend: -.20, z: .030, jag: .20 },
          { count: 21, reach: .70, width: .092, bend: -.14, z: -.045 },
          { count: 21, reach: .66, width: .092, bend: -.14, z: .085 },
        ],
        scales: [
          { count: 19, from: .20, to: .56, size: .078, bend: -.03 }, { count: 22, from: .12, to: .41, size: .068, bend: -.02 }, { count: 25, from: .05, to: .28, size: .058 },
          { count: 28, from: .00, to: .17, size: .048 }, { count: 30, from: -.035, to: .09, size: .040 },
        ],
      });
      crystals(w, on, [.75, .95, 1.35, 1.0, .8]);
    },
    lower(w) {
      const on = buildWing(w, {
        bone: [[.02, .02], [.14, .08], [.30, .10], [.46, .04]], arm: .034, piping: .010, crowd: .9,
        tips: [[2.02, -.10], [1.98, -.58], [1.76, -.98], [1.44, -1.22], [1.10, -1.30], [.78, -1.24], [.50, -1.02], [.30, -.70]],
        long: [
          { count: 13, width: .112, bend: .24, z: .02, role: 'leafVein', narrow: .2, jag: .22 },
          { count: 15, reach: .50, width: .080, bend: .10, z: -.045 },
          { count: 15, reach: .46, width: .080, bend: .10, z: .075 },
        ],
        scales: [{ count: 13, from: .10, to: .34, size: .060 }, { count: 15, from: .03, to: .21, size: .050 }, { count: 16, from: -.03, to: .11, size: .040 }],
      });
      crystals(w, on, [.7, .85]);
    },
  },
};

// มุมปีกแต่ละข้างจากจังหวะบิน · low = คู่ล่าง ใช้จังหวะตามหลังคู่บน
// wrap = ห่อตัว (นางฟ้า) · coil = หุบเตรียมพุ่ง (ปีกดำ) · bloom 0..1 = คลี่ทีละชั้น (หงส์)
export function formAngles(form, open, flight, side, low, extra, out) {
  const { up, low: down = [0, 0], lowYaw = 0, lowFold = 1, fold, yaw } = form.pose;
  const right = side > 0;
  let motion = null;
  if (flight) motion = low ? (right ? flight.left2 : flight.right2) : (right ? flight.left : flight.right);
  wingAngles(open, motion, extra, out);
  const { cruise = 0, stretch = 0, lying = 0 } = extra, shut = (1 - open) * (1 - lying);
  if (low) {
    out.z += mix(down[0], down[1] - .10 * cruise, open);
    // ตอนหุบ คู่ล่างลู่ไปข้างหลังและไม่ม้วนเข้าหาตัว ปลายขนจึงไม่ทะลุแขน
    out.y += open * .34 * cruise + shut * lowYaw;
    out.fold *= mix(lowFold, 1, open);
  } else {
    out.z += mix(up[0], up[1], open);
    out.y += shut * yaw;
    out.fold *= mix(fold, 1, open);
  }
  out.fold -= .42 * stretch;
  out.y -= .20 * stretch;
  const wrap = flight?.wrap ?? 0, coil = flight?.coil ?? 0, bloom = flight?.bloom ?? 1;
  if (wrap > 0) {
    out.x = mix(out.x, low ? -.10 : .12, wrap);
    out.y = mix(out.y, low ? -1.20 : -1.38, wrap);
    out.z = mix(out.z, low ? -.45 : -.12, wrap);
    out.tip = mix(out.tip, -1.05, wrap);
    out.fold = mix(out.fold, .62, wrap);
    out.twist *= 1 - wrap;
    out.flex *= 1 - wrap;
  }
  if (coil > 0) {
    out.y = mix(out.y, .92, coil);
    out.z = mix(out.z, .34, coil);
    out.fold = mix(out.fold, 1.25, coil);
    out.tip = mix(out.tip, .30, coil);
  }
  if (bloom < 1) {
    // คู่บนคลี่ก่อน คู่ล่างตามมา เลยเป้าเล็กน้อยแล้วค่อยเข้าที่
    const t = Math.min(1, Math.max(0, low ? bloom * 1.6 - .6 : bloom * 1.6));
    const eased = 1 + 2.1 * (t - 1) ** 3 + 1.1 * (t - 1) ** 2;
    out.fold = mix(1.05, out.fold, eased);
    out.y = mix(.70, out.y, eased);
    out.z = mix(low ? -.55 : .50, out.z, eased);
  }
  return out;
}
