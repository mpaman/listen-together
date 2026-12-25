// ท่าถือ ตี และกันของอาวุธทั้งห้า วางเป็นคีย์ทั้งตัว: ง้าง (ถ่ายน้ำหนัก) → สะโพกนำ → อกตาม → อาวุธถึงเป้า → ไหลตามแรง → เก็บ
// เวลาในคีย์: 0 = เริ่ม · 1 = จังหวะโดนที่เซิร์ฟเวอร์กำหนด · 2 = จบ · ภาพเปลี่ยนได้โดยไม่แตะกติกา
import { P, blend, clamp, makePose, makeTrack, mix, poseOf, sampleTrack, smooth } from './lounge-motion-pose.js';

const TAU = Math.PI * 2;
// ---------- ท่าถือ: ยืน / เดิน / วิ่ง ----------
// hand = จุดกำ · aim = ทิศจากด้ามไปปลาย · edge = แนวคมหรือหน้าอาวุธ
const hold = (hand, aim, edge, more = {}) => ({ hand, aim, edge, ...more });
const CARRY = {
  // ดาบ: ยืนลดปลายพร้อมใช้ วิ่งลากปลายต่ำไว้ข้างหลังเป็นแนวเดียวกับแขน แขนจึงแกว่งได้เต็มและคมพ้นขา
  sword: {
    idle: hold([-.50, .62, .20], [-.30, -.40, .87], [.05, -.9, -.4]),
    walk: hold([-.53, .62, .10], [-.36, -.36, .86], [.05, -.9, -.4]),
    run: hold([-.58, .70, -.12], [-.40, -.20, -.89], [-.1, -1, .2]),
    swing: [.13, .14], drag: .45,
  },
  // ค้อน: พักน้ำหนักบนบ่า เข่าและอกรับแรงกระแทกแทนการยื่นแขนค้าง
  hammer: {
    idle: hold([-.47, .93, .27], [-.42, .66, -.62], [.45, .7, .55]),
    walk: hold([-.47, .94, .26], [-.42, .68, -.60], [.45, .7, .55]),
    run: hold([-.45, .92, .30], [-.46, .74, -.49], [.45, .6, .65], { twin: .92, twinAt: -.17 }),
    swing: [.018, .03], drag: .35, heavy: 1,
  },
  // คทา: ยืนยันพื้น เดินใช้เหมือนไม้เท้า วิ่งถือกลางลำขนานตัว
  staff: {
    idle: hold([-.55, .96, .20], [-.07, 1, .03], [1, 0, 0], { slide: .56 }),
    walk: hold([-.53, .90, .16], [-.12, .98, .16], [1, 0, 0], { slide: .30 }),
    run: hold([-.52, .70, .02], [-.30, .34, .89], [1, 0, 0], { slide: .10 }),
    swing: [.12, .10], drag: .5,
  },
  // ธนู: ลดคันไว้ข้างตัว สายหันเข้าหาหลัง
  bow: {
    idle: hold([-.52, .64, .16], [-.12, .42, .90], [1, 0, .1]),
    walk: hold([-.52, .65, .10], [-.14, .34, .93], [1, 0, .1]),
    run: hold([-.50, .74, .06], [-.22, .30, .93], [1, 0, .2]),
    swing: [.12, .16], drag: .45,
  },
  // มีดคู่: ยืนย่อพร้อมพุ่ง วิ่งแบบนินจา แขนทอดหลัง ใบมีดชี้ตามลม
  dagger: {
    idle: hold([-.46, .72, .27], [.10, .22, .97], [0, -1, .2]),
    walk: hold([-.50, .68, .18], [.02, .10, 1], [0, -1, .1]),
    run: hold([-.52, .70, -.36], [-.30, -.18, -.94], [-.1, -1, .2]),
    swing: [.13, .045], drag: .5, dual: true,
  },
};
export const isMelee = (kind) => Object.hasOwn(CARRY, kind);

function putHand(out, at, hand, aim, edge, sign) {
  for (let i = 0; i < 3; i++) {
    const flip = i === 0 ? sign : 1;
    out[at + i] = hand[i] * flip;
    out[at + 3 + i] = aim[i] * flip;
    out[at + 6 + i] = edge[i] * flip;
  }
}
function holdPose(data, out) {
  putHand(out, P.Rx, data.hand, data.aim, data.edge, 1);
  if (data.dual) putHand(out, P.Lx, data.hand, data.aim, data.edge, -1);
  out[P.twin] = data.twin ?? 0;
  out[P.twinAt] = data.twinAt ?? -.17;
  out[P.slide] = data.slide ?? 0;
  return out;
}
const holds = Object.fromEntries(Object.entries(CARRY).map(([kind, data]) => [kind,
  Object.fromEntries(['idle', 'walk', 'run'].map((mode) => [mode, holdPose({ ...data[mode], dual: data.dual }, makePose())]))]));

const FROM = P.Rx, TO = P.slide;
const mixed = makePose();
// ซ้อนท่าถือบนท่าก้าว: แขนยังแกว่งจากไหล่ อาวุธตามหลังแขนเล็กน้อย
export function applyCarry(out, kind, { phase = 0, moving = 0, run = 0 }) {
  const data = CARRY[kind], set = holds[kind];
  if (!data) return out;
  const free = [out[P.Lx], out[P.Ly], out[P.Lz], out[P.Lax], out[P.Lay], out[P.Laz], out[P.Lex], out[P.Ley], out[P.Lez]];
  mixed.set(set.idle);
  for (let i = FROM; i <= TO; i++) mixed[i] = mix(mixed[i], mix(set.walk[i], set.run[i], run), moving);
  const amp = mix(data.swing[0], data.swing[1], run) * moving;
  const sway = (at, a) => {
    const w = Math.cos(a), late = Math.cos(a - .75), bounce = Math.cos(phase * TAU * 2 - .8);
    mixed[at + 2] += amp * w;
    mixed[at + 1] += amp * .35 * Math.abs(w) + .022 * bounce * moving;
    // ปลายอาวุธช้ากว่ามือ เห็นน้ำหนักโดยไม่ต้องแกว่งกว้าง
    mixed[at + 4] += data.drag * amp * 1.5 * late;
    mixed[at + 3] += data.drag * amp * .8 * Math.sin(a - .75);
  };
  sway(P.Rx, phase * TAU - .18);
  if (data.dual) sway(P.Lx, phase * TAU - .18 + Math.PI);
  else for (let i = 0; i < 9; i++) mixed[P.Lx + i] = free[i];
  if (data.heavy) {
    out[P.croll] += .05; out[P.cyaw] -= .10 * (1 - run); out[P.cpitch] += .03;
    out[P.py] -= .015 + .012 * moving;
  }
  if (kind === 'dagger') { // จุดศูนย์ถ่วงต่ำ อกโน้มนำเท้า
    out[P.py] -= .045 * (1 - moving) + .02 * run;
    out[P.cpitch] += .08 + .12 * run; out[P.ppitch] += .05 * run; out[P.hpitch] += .02;
  }
  for (let i = FROM; i <= TO; i++) out[i] = mixed[i];
  return out;
}

// ---------- ท่าตี ----------
const GROUND = { lx: .19, lz: .10, lyaw: .12, rx: -.18, rz: -.14, ryaw: -.42 };
// ย่อชื่อช่องที่ใช้บ่อย: b = [ย่อ, เดินหน้า, สะโพกบิด, สะโพกก้ม, อกบิด, อกก้ม, อกเอียง]
function key(t, { r, ra, re, l, la, le, b = [], feet = {}, head = [0, 0], hold: rest, ...more }) {
  const [py = 0, pz = 0, pyaw = 0, ppitch = 0, cyaw = 0, cpitch = 0, croll = 0] = b;
  const hand = (name, at, dir, edge) => ({
    ...(at && { [name + 'x']: at[0], [name + 'y']: at[1], [name + 'z']: at[2] }),
    ...(dir && { [name + 'ax']: dir[0], [name + 'ay']: dir[1], [name + 'az']: dir[2] }),
    ...(edge && { [name + 'ex']: edge[0], [name + 'ey']: edge[1], [name + 'ez']: edge[2] }),
  });
  return { t, hold: rest, v: poseOf({
    ...GROUND, py: py - .03, pz, pyaw, ppitch, cyaw, cpitch, croll, hyaw: head[0], hpitch: head[1],
    elbowR: .6, elbowL: .6, ...feet, ...hand('R', r, ra, re), ...hand('L', l, la, le), ...more,
  }) };
}
const STEP_IN = { lx: .17, lz: -.20, lpitch: .45, lyaw: .1, rx: -.17, rz: .27, ryaw: -.10 };
const LUNGE = { lx: .18, lz: -.34, lpitch: .62, lyaw: .2, rx: -.15, rz: .40, ryaw: -.04 };
const HALF = { rx: -.18, rz: .08, ry: .09, ryaw: -.2, lz: -.05 };
const BACK = { lx: .20, lz: .20, rx: -.20, rz: -.24, ryaw: -.55 };
const WIDE = { lx: .25, lz: .10, lyaw: .3, rx: -.25, rz: .06, ryaw: -.3, knee: .25 };

const MOVES = {
  sword: {
    // ฟันเฉียงขวาบนลงซ้าย · สวนกลับแนวนอน · สองมือฟันดิ่ง · แทงพุ่ง ต่อเนื่องกันเป็นวงเดียว
    slash: [
      key(0, { r: [-.50, .80, .20], ra: [-.35, .3, .85], re: [.3, -.8, .3], l: [.40, .84, .30] }),
      key(.52, { r: [-.56, 1.32, .02], ra: [-.22, .74, -.64], re: [-.3, .5, .8], l: [.24, .98, .64], b: [-.05, -.05, -.32, .02, -.42, -.05, .06], feet: BACK, head: [.05, .02] }),
      key(.78, { r: [-.50, 1.30, .42], ra: [-.50, .82, .28], re: [.3, -.3, .9], l: [.44, .88, .40], b: [-.05, .05, .02, .08, -.18, .05, .04], feet: HALF }),
      key(1, { r: [-.14, 1.00, .80], ra: [.10, .16, 1], re: [.7, -.7, .1], l: [.56, .76, -.06], b: [-.08, .13, .26, .12, .20, .16, -.05], feet: STEP_IN, head: [0, .05] }),
      key(1.24, { r: [.24, .68, .60], ra: [.80, -.46, .30], re: [.1, -.7, -.7], l: [.56, .72, -.20], b: [-.09, .15, .32, .13, .34, .20, -.08], feet: STEP_IN, head: [.05, .06] }),
      key(1.55, { r: [.20, .68, .56], ra: [.80, -.50, .22], re: [.1, -.7, -.7], l: [.55, .74, -.14], b: [-.07, .12, .24, .09, .28, .13, -.05], feet: STEP_IN }),
      key(2, { r: [-.34, .72, .34], ra: [-.10, -.1, 1], re: [.3, -.9, .1], l: [.44, .82, .14] }),
    ],
    slice: [
      key(0, { r: [.12, .78, .56], ra: [.80, -.1, .5], re: [0, -.4, -.8], l: [.50, .80, .2], feet: STEP_IN }),
      key(.5, { r: [.24, .98, .52], ra: [.90, .12, -.30], re: [-.4, 0, -.9], l: [.54, .80, .02], b: [-.05, .03, .34, .05, .42, .08, -.05], feet: STEP_IN, head: [-.03, .02] }),
      key(.78, { r: [.12, 1.0, .72], ra: [.80, .10, .55], re: [-.6, -.1, .8], l: [.56, .82, .12], b: [-.06, .08, .12, .08, .16, .10], feet: { lx: .19, lz: .06, ly: .07, rx: -.17, rz: .10 } }),
      key(1, { r: [-.18, 1.0, .82], ra: [-.08, .06, 1], re: [-1, -.1, 0], l: [.56, .82, .30], b: [-.07, .12, -.20, .09, -.18, .11, .03], feet: { lx: .19, lz: .29, rx: -.18, rz: -.20, rpitch: .35, ryaw: -.3 } }),
      key(1.24, { r: [-.72, 1.0, .36], ra: [-.95, .12, .02], re: [-.1, 0, -1], l: [.52, .84, .46], b: [-.07, .13, -.32, .07, -.36, .08, .05], feet: { lx: .19, lz: .29, rx: -.18, rz: -.20, rpitch: .4, ryaw: -.3 } }),
      key(1.55, { r: [-.70, .94, .28], ra: [-.93, .04, -.16], re: [-.1, 0, -1], l: [.52, .82, .40], b: [-.06, .10, -.24, .05, -.26, .06, .04], feet: { lx: .19, lz: .29, rx: -.18, rz: -.20, rpitch: .3, ryaw: -.3 } }),
      key(2, { r: [-.50, .70, .2], ra: [-.3, -.2, .9], re: [.1, -.9, -.2] }),
    ],
    chop: [
      key(0, { r: [-.50, .9, .3], ra: [-.4, .5, .6], re: [0, -.6, .8], twinAt: -.15 }),
      key(.5, { r: [-.42, 1.42, .16], ra: [-.24, .78, -.58], re: [0, .5, .85], twin: 1, twinAt: -.15, b: [.0, -.07, -.16, -.10, -.26, -.17], feet: BACK, head: [.03, -.06] }),
      key(.78, { r: [-.32, 1.38, .46], ra: [-.16, .88, .42], re: [0, -.4, .9], twin: 1, twinAt: -.15, b: [.01, .04, .02, .06, -.08, .03], feet: HALF }),
      key(1, { r: [-.10, .92, .72], ra: [.04, -.06, 1], re: [0, -1, -.1], twin: 1, twinAt: -.15, b: [-.14, .15, .08, .24, .06, .30], feet: LUNGE, head: [0, .14] }),
      key(1.2, { r: [-.06, .66, .60], ra: [.06, -.46, .88], re: [0, -.9, -.4], twin: 1, twinAt: -.15, b: [-.18, .16, .10, .28, .08, .38], feet: LUNGE, head: [0, .18] }),
      key(1.58, { r: [-.07, .68, .57], ra: [.04, -.40, .9], re: [0, -.9, -.4], twin: 1, twinAt: -.15, b: [-.14, .12, .08, .20, .06, .28], feet: LUNGE, head: [0, .1] }),
      key(2, { r: [-.46, .70, .22], ra: [-.2, -.2, 1], re: [0, -1, -.2] }),
    ],
    jab: [
      key(0, { r: [-.5, .8, .1], ra: [-.1, 0, 1], re: [0, -1, 0] }),
      key(.55, { r: [-.54, .80, -.20], ra: [.12, .10, 1], re: [.2, -1, 0], l: [.18, 1.00, .66], b: [-.09, -.10, -.44, .02, -.38, .04], feet: BACK, head: [.05, .02] }),
      key(1, { r: [-.13, 1.03, .94], ra: [.05, .01, 1], re: [.2, -1, 0], l: [.54, .78, -.30], b: [-.13, .20, .36, .14, .30, .15], feet: LUNGE, head: [0, .04] }),
      key(1.3, { r: [-.14, 1.02, .92], ra: [.05, -.02, 1], re: [.2, -1, 0], l: [.54, .78, -.28], b: [-.12, .19, .32, .13, .26, .14], feet: LUNGE }),
      key(2, { r: [-.46, .72, .2], ra: [-.2, -.2, 1], re: [.1, -1, 0] }),
    ],
  },
  hammer: {
    // แรงมาจากขา: ย่อโหลดน้ำหนัก เหยียดตัวยกค้อน แล้วทิ้งทั้งตัวลง ค้อนถึงพื้นก่อนอกหยุด
    slam: [
      key(0, { r: [-.46, .92, .3], ra: [-.4, .7, -.6], re: [.4, .7, .5], twin: .6, twinAt: -.17 }),
      key(.26, { r: [-.46, .84, .18], ra: [-.50, .52, -.70], re: [.4, .7, .5], twin: 1, twinAt: -.33, slide: .16, b: [-.15, -.06, -.36, .12, -.28, .12, .05], feet: BACK, head: [.05, .05] }),
      key(.62, { r: [-.44, 1.50, .06], ra: [-.24, .62, -.75], re: [0, .5, .85], twin: 1, twinAt: -.35, slide: .18, b: [.03, -.08, -.24, -.13, -.26, -.20, .05], feet: { ...BACK, rpitch: .25 }, head: [.06, -.10] }),
      key(.80, { r: [-.32, 1.52, .44], ra: [-.14, .95, .12], re: [0, -.1, 1], twin: 1, twinAt: -.25, slide: .08, b: [.02, .03, -.02, .05, -.08, .0], feet: { ...HALF, ry: .12 } }),
      key(1, { r: [-.12, .66, .70], ra: [.06, -.74, .67], re: [0, -.67, -.74], twin: 1, twinAt: -.17, b: [-.24, .13, .10, .38, .08, .46], feet: { ...LUNGE, rx: -.24, lx: .24, knee: .2 }, head: [0, .26] }),
      key(1.1, { r: [-.12, .63, .69], ra: [.06, -.75, .66], re: [0, -.66, -.75], twin: 1, twinAt: -.17, b: [-.26, .12, .10, .41, .08, .50], feet: { ...LUNGE, rx: -.24, lx: .24, knee: .24 }, head: [0, .28] }),
      key(1.5, { r: [-.15, .64, .64], ra: [.03, -.70, .7], re: [0, -.7, -.7], twin: 1, twinAt: -.17, b: [-.20, .09, .06, .32, .04, .40], feet: { ...LUNGE, rx: -.24, lx: .24, knee: .2 }, head: [0, .2] }),
      key(2, { r: [-.46, .86, .32], ra: [-.45, .55, -.4], re: [.4, .7, .5], twin: .5, twinAt: -.17 }),
    ],
    // หมุนทั้งตัวหนึ่งรอบ (รากหมุนใน lounge-model) แขนเหยียดให้หัวค้อนถ่วงวงกว้าง
    spinslam: [
      key(0, { r: [-.40, .86, .4], ra: [-.5, .5, .2], re: [0, 0, 1], twin: 1, twinAt: -.17 }),
      key(.35, { r: [-.42, .84, .42], ra: [-.86, .08, -.40], re: [-.3, .1, .9], twin: 1, twinAt: -.17, b: [-.13, -.03, -.26, .06, -.34, .08, .05], feet: WIDE }),
      key(1, { r: [-.18, .88, .66], ra: [-.38, .04, .92], re: [.9, 0, .4], twin: 1, twinAt: -.17, b: [-.12, .0, .10, .02, .12, .06, .10], feet: WIDE, head: [.15, .04] }),
      key(1.35, { r: [-.05, .84, .64], ra: [.35, -.06, .93], re: [.9, 0, -.4], twin: 1, twinAt: -.17, b: [-.14, .02, .22, .06, .26, .12, .06], feet: WIDE }),
      key(2, { r: [-.46, .88, .32], ra: [-.45, .6, -.45], re: [.4, .7, .5], twin: .5, twinAt: -.17 }),
    ],
  },
  staff: {
    // ดึงพลังเข้าหาตัว ยกหัวคทา แล้วผลักออกด้วยไหล่ มือซ้ายส่งทิศ
    cast: [
      key(0, { r: [-.5, .95, .25], ra: [-.1, 1, .1], re: [1, 0, 0], slide: .3 }),
      key(.38, { r: [-.42, 1.02, .22], ra: [-.22, .90, -.30], re: [1, .2, 0], l: [.20, .92, .40], la: [-.6, .6, .5], b: [-.09, -.07, -.30, .05, -.30, .10, .03], feet: BACK, head: [.04, .06] }),
      key(.72, { r: [-.42, 1.32, .30], ra: [-.18, .96, -.18], re: [1, .2, 0], l: [.30, 1.12, .36], la: [-.4, .9, .1], b: [.02, -.03, -.16, -.07, -.18, -.12], feet: BACK, head: [.03, -.08] }),
      key(1, { r: [-.20, 1.08, .74], ra: [.06, .55, .84], re: [1, 0, 0], l: [.30, 1.10, .60], la: [-.2, 1, .1], b: [-.09, .13, .22, .10, .22, .13], feet: STEP_IN, head: [0, .04] }),
      key(1.35, { r: [-.21, 1.05, .74], ra: [.06, .50, .86], re: [1, 0, 0], l: [.34, 1.08, .56], la: [-.2, 1, .1], b: [-.08, .12, .18, .09, .18, .11], feet: STEP_IN }),
      key(2, { r: [-.5, .95, .22], ra: [-.08, 1, .08], re: [1, 0, 0], slide: .4 }),
    ],
  },
  bow: {
    // หันข้าง ยกคันพร้อมง้าง ดึงด้วยสะบัก ปล่อยแล้วมือหลังดีดกลับ คันโน้มไปหน้า
    shoot: [
      key(0, { r: [-.40, .84, .5], ra: [-.1, .8, .6], re: [1, 0, 0], l: [.1, .9, .5] }),
      key(.34, { r: [-.22, 1.10, .72], ra: [-.14, .98, .10], re: [1, 0, 0], l: [-.08, 1.08, .60], la: [0, 1, 0], b: [-.02, 0, .32, .0, .30, .02], feet: { lx: .21, lz: -.17, lyaw: .75, rx: -.18, rz: .17, ryaw: -.05 }, elbowL: 1.3, elbowR: .7 }),
      key(.86, { r: [-.18, 1.13, .82], ra: [-.10, .99, .04], re: [1, 0, 0], l: [.17, 1.16, .24], la: [0, 1, .1], b: [-.045, -.02, .40, -.02, .38, -.03, -.02], feet: { lx: .21, lz: -.17, lyaw: .75, rx: -.18, rz: .17, ryaw: -.05 }, elbowL: 1.5, elbowR: .7, head: [0, .03] }),
      key(1, { r: [-.18, 1.13, .83], ra: [-.10, .99, .04], re: [1, 0, 0], l: [.19, 1.16, .20], la: [0, 1, .1], b: [-.045, -.02, .41, -.02, .40, -.03, -.02], feet: { lx: .21, lz: -.17, lyaw: .75, rx: -.18, rz: .17, ryaw: -.05 }, elbowL: 1.5, elbowR: .7, head: [0, .03] }),
      key(1.16, { r: [-.19, 1.10, .85], ra: [-.06, .88, .46], re: [1, 0, 0], l: [.50, 1.10, -.10], la: [.2, 1, .1], b: [-.03, .02, .44, .01, .46, -.05, -.02], feet: { lx: .21, lz: -.17, lyaw: .75, rx: -.18, rz: .17, ryaw: -.05 }, elbowL: 1.2, elbowR: .7 }),
      key(1.5, { r: [-.20, 1.08, .82], ra: [-.06, .92, .36], re: [1, 0, 0], l: [.54, .96, .02], la: [.2, .8, .5], b: [-.03, .02, .36, .01, .36, -.02], feet: { lx: .21, lz: -.17, lyaw: .75, rx: -.18, rz: .17, ryaw: -.05 }, elbowL: .9, elbowR: .7 }),
      key(2, { r: [-.50, .70, .25], ra: [-.12, .45, .9], re: [1, 0, .1] }),
    ],
    // วางกับดัก: คุกเข่าลง มือว่างกดพื้น คันธนูยกพ้นพื้น
    chop: [
      key(0, { r: [-.50, .74, .2], ra: [-.12, .45, .9], re: [1, 0, .1] }),
      key(.5, { r: [-.54, .70, .10], ra: [-.30, .62, .72], re: [1, 0, .3], l: [.26, .68, .46], b: [-.18, .02, .16, .30, .14, .26], feet: { lx: .19, lz: -.16, lpitch: .5, rx: -.19, rz: .22 }, head: [0, .22] }),
      key(1, { r: [-.56, .62, .06], ra: [-.36, .70, .62], re: [1, 0, .3], l: [.12, -.13, .52], la: [-.4, -.3, 1], b: [-.34, .05, .24, .58, .18, .54, -.06], feet: { lx: .20, lz: -.24, lpitch: .95, rx: -.20, rz: .26, knee: .2 }, head: [0, .42] }),
      key(1.35, { r: [-.56, .62, .06], ra: [-.36, .70, .62], re: [1, 0, .3], l: [.12, -.09, .52], la: [-.4, -.3, 1], b: [-.33, .05, .22, .56, .16, .50, -.05], feet: { lx: .20, lz: -.24, lpitch: .95, rx: -.20, rz: .26, knee: .2 }, head: [0, .38] }),
      key(2, { r: [-.50, .70, .2], ra: [-.12, .45, .9], re: [1, 0, .1] }),
    ],
  },
  dagger: {
    // แทงขวา → ปาดซ้าย → กากบาทสองมือ ลำตัวบิดสลับข้างต่อเนื่อง
    jab: [
      key(0, { r: [-.44, .86, .3], ra: [.1, .1, 1], re: [0, -1, 0], l: [.40, .90, .36], la: [-.2, .4, .9], le: [0, -1, 0] }),
      key(.5, { r: [-.54, .80, -.16], ra: [.16, .12, 1], re: [0, -1, 0], l: [.26, 1.02, .62], la: [-.45, .55, .7], le: [0, -.8, .5], b: [-.08, -.05, -.36, .04, -.36, .06], feet: BACK }),
      key(1, { r: [-.08, 1.03, .92], ra: [.04, .02, 1], re: [.2, -1, 0], l: [.52, .92, .28], la: [-.45, .55, .7], le: [0, -.8, .5], b: [-.11, .17, .34, .12, .32, .15], feet: LUNGE, head: [0, .04] }),
      key(1.25, { r: [-.10, 1.01, .89], ra: [.06, -.04, 1], re: [.2, -1, 0], l: [.52, .90, .28], la: [-.45, .55, .7], le: [0, -.8, .5], b: [-.10, .15, .28, .11, .26, .13], feet: LUNGE }),
      key(2, { r: [-.46, .74, .28], ra: [.10, .2, 1], re: [0, -1, 0], l: [.46, .74, .28], la: [-.10, .2, 1], le: [0, -1, 0] }),
    ],
    dslice: [
      key(0, { r: [-.30, .92, .56], ra: [.2, .1, 1], re: [0, -1, 0], l: [.44, .98, .2], la: [-.3, .5, .8], le: [0, -.8, .5], feet: STEP_IN }),
      key(.5, { r: [-.26, .98, .64], ra: [.5, .5, .7], re: [0, -.8, .5], l: [.66, 1.16, .04], la: [.45, .65, -.55], le: [.5, 0, .8], b: [-.08, .02, .36, .06, .38, .06], feet: STEP_IN }),
      key(1, { r: [-.58, .86, .16], ra: [.3, .4, .9], re: [0, -.8, .5], l: [.10, 1.0, .78], la: [-.22, .02, 1], le: [-1, -.4, 0], b: [-.11, .14, -.26, .11, -.24, .14], feet: { lx: .17, lz: .33, rx: -.18, rz: -.26, rpitch: .5, ryaw: -.2 } }),
      key(1.28, { r: [-.58, .84, .12], ra: [.3, .4, .9], re: [0, -.8, .5], l: [-.26, .78, .62], la: [-.85, -.3, .4], le: [-.3, -.5, -.8], b: [-.10, .14, -.34, .11, -.36, .16], feet: { lx: .17, lz: .33, rx: -.18, rz: -.26, rpitch: .5, ryaw: -.2 } }),
      key(2, { r: [-.46, .74, .28], ra: [.10, .2, 1], re: [0, -1, 0], l: [.46, .74, .28], la: [-.10, .2, 1], le: [0, -1, 0] }),
    ],
    dchop: [
      key(0, { r: [-.40, .9, .3], ra: [-.1, .5, .8], re: [0, -.8, .5], l: [.40, .9, .3], la: [.1, .5, .8], le: [0, -.8, .5] }),
      key(.55, { r: [-.54, 1.36, .22], ra: [-.36, .82, -.42], re: [.5, .2, .8], l: [.54, 1.36, .22], la: [.36, .82, -.42], le: [-.5, .2, .8], b: [.03, -.05, 0, -.12, 0, -.20], feet: { ...BACK, lpitch: .2, rpitch: .3 }, head: [0, -.05] }),
      key(1, { r: [-.06, .98, .84], ra: [.42, -.08, .9], re: [.6, -.8, 0], l: [.08, .92, .78], la: [-.42, -.08, .9], le: [-.6, -.8, 0], b: [-.17, .16, 0, .24, 0, .28], feet: LUNGE, head: [0, .10] }),
      key(1.24, { r: [.14, .70, .64], ra: [.70, -.40, .58], re: [.5, -.8, -.2], l: [-.14, .76, .70], la: [-.70, -.40, .58], le: [-.5, -.8, -.2], b: [-.19, .16, 0, .28, 0, .34], feet: LUNGE, head: [0, .14] }),
      key(2, { r: [-.46, .74, .28], ra: [.10, .2, 1], re: [0, -1, 0], l: [.46, .74, .28], la: [-.10, .2, 1], le: [0, -1, 0] }),
    ],
  },
};
MOVES.dagger.stab = MOVES.dagger.jab;
const tracks = Object.fromEntries(Object.entries(MOVES).map(([kind, moves]) => [kind,
  Object.fromEntries(Object.entries(moves).map(([type, keys]) => [type, makeTrack(keys)]))]));

export function hasStrike(kind, type) {
  return Object.hasOwn(tracks, kind) && Object.hasOwn(tracks[kind], type);
}
// แปลงเวลาในท่าเป็นเวลาในคีย์ จังหวะโดนตรงกับที่เซิร์ฟเวอร์ตัดสินเสมอ
export function strikeTime({ t, dur, hit }) {
  const at = clamp(hit ?? .42, .01, .95), p = clamp(t / dur);
  return p < at ? p / at : 1 + (p - at) / (1 - at);
}
const ahead = makePose(), behind = makePose();
// สะโพกมาก่อนอก และอกมาก่อนอาวุธเล็กน้อย จึงเห็นแรงส่งเป็นทอด (kinetic chain)
export function strikePose(kind, gesture, out = makePose()) {
  if (!hasStrike(kind, gesture?.type)) return null;
  const track = tracks[kind][gesture.type];
  const time = strikeTime(gesture);
  sampleTrack(track, time, out);
  const lead = .10 * (1 - Math.abs(time - 1));
  if (lead > 0) {
    sampleTrack(track, Math.min(2, time + lead), ahead);
    for (let i = P.px; i <= P.proll; i++) out[i] = ahead[i];
    sampleTrack(track, Math.max(0, time + lead * .4), behind);
    for (let i = P.cyaw; i <= P.croll; i++) out[i] = behind[i];
  }
  return out;
}
// น้ำหนักเข้า/ออกจากท่าถือที่กำลังเดินอยู่จริง ณ ตอนนั้น
export function strikeWeight(gesture) {
  const time = strikeTime(gesture);
  return smooth(time / .42) * (1 - smooth((time - 1.52) / .48));
}
export const spinTurn = (gesture) => {
  const time = strikeTime(gesture);
  const t = clamp(time < 1 ? time * .78 : .78 + (time - 1) * .5);
  return TAU * (t * t * (3 - 2 * t));
};

// ---------- ท่ากันประจำอาชีพ ----------
const guards = {
  // อัศวิน: ดาบพาดเฉียงหน้าอก มือซ้ายหนุนใบ เท้าตั้งหลัก
  sword: key(0, { r: [-.34, .92, .50], ra: [.80, .56, .22], re: [.1, -.35, 1], l: [.24, 1.33, .58], la: [.8, .56, .2], b: [-.11, -.02, -.18, .08, -.12, .08, .04], feet: { lx: .22, lz: .20, lyaw: .1, rx: -.22, rz: -.17, ryaw: -.6 }, elbowL: .8, elbowR: .7, head: [.04, .08] }),
  // คนเถื่อน: ด้ามค้อนขวางลำตัวสองมือ ก้มไหล่รับแรง
  hammer: key(0, { r: [-.36, .84, .56], ra: [.96, .14, .14], re: [0, -.2, 1], twin: 1, twinAt: .52, b: [-.18, .03, -.14, .20, -.06, .18, .02], feet: { ...WIDE, lz: .20, rz: -.12 }, elbowL: .9, elbowR: .9, head: [0, .10] }),
  // จอมเวท: คทาตั้งหน้าตัว มือซ้ายกางฝ่ามือส่งวงเวท
  staff: key(0, { r: [-.20, .98, .60], ra: [.05, 1, .02], re: [1, 0, 0], l: [.34, 1.16, .60], la: [-.25, 1, -.1], slide: .20, b: [-.06, -.02, -.14, .03, -.10, .02], feet: { lx: .19, lz: .15, rx: -.19, rz: -.14, ryaw: -.4 }, elbowL: .9, elbowR: .8, head: [.03, .05] }),
  // นักธนู: ย่อหลบหลังคันธนูที่ขวางเฉียง มือซ้ายประคองปลายคัน
  bow: key(0, { r: [-.18, .88, .68], ra: [.86, .40, .10], re: [.6, -.7, 0], l: [.42, .98, .30], b: [-.18, -.04, .24, .12, .16, .16, -.04], feet: { lx: .21, lz: -.20, lpitch: .35, lyaw: .4, rx: -.20, rz: .20 }, elbowL: .9, elbowR: 1, head: [-.02, .10] }),
  // นักฆ่า: ไขว้มีดเป็นกากบาท ตัวต่ำพร้อมสวน
  dagger: key(0, { r: [-.10, 1.00, .60], ra: [.62, .74, .20], re: [.3, -.3, 1], l: [.12, .97, .68], la: [-.62, .74, .20], le: [-.3, -.3, 1], b: [-.17, 0, -.10, .16, -.06, .16], feet: { lx: .20, lz: .22, rx: -.21, rz: -.20, rpitch: .3, ryaw: -.4 }, elbowL: 1, elbowR: 1, head: [0, .08] }),
};
export const hasGuard = (kind) => Object.hasOwn(guards, kind);
export function guardPose(kind, time, out = makePose()) {
  if (!hasGuard(kind)) return null;
  out.set(guards[kind].v);
  const breath = Math.sin(time * 2.6);
  out[P.py] += .008 * breath;
  out[P.Ry] += .008 * breath; out[P.Ly] += .008 * breath;
  out[P.cyaw] += .012 * Math.sin(time * 1.3);
  return out;
}
// แรงกระแทกตอนกันติด: ถอยน้ำหนักลงขาหลัง แขนยุบแล้วดันคืน
export function addRecoil(out, k) {
  if (Math.abs(k) < .002) return out;
  out[P.pz] -= .10 * k; out[P.py] -= .05 * k;
  out[P.ppitch] -= .10 * k; out[P.cpitch] -= .16 * k; out[P.hpitch] -= .10 * k;
  out[P.Rz] -= .16 * k; out[P.Lz] -= .16 * k; out[P.Ry] += .05 * k; out[P.Ly] += .05 * k;
  return out;
}

// ย่อลงเร็วให้เท้าหน้ารับแรง แล้วค่อยคืนสะโพกเมื่อความเร็วลดลง
export function slideAmount(progress) {
  const t = clamp(Math.min(progress / .22, (1 - progress) / .31));
  return t * t * (3 - 2 * t);
}
export function slidePose(progress, out) {
  const back = smooth((progress - .55) / .45);
  blend(out, poseOf({
    py: -.25, pz: -.10, pyaw: -.45, ppitch: -.16, cyaw: .24, cpitch: .30, croll: .14, hyaw: 0, hpitch: .04, hroll: .03,
    rx: -.16, ry: .02, rz: .52 - .14 * back, rpitch: -.18, ryaw: -.05,
    lx: .24, ly: .05, lz: -.20 + .18 * back, lpitch: .85, lyaw: .35, knee: .22,
    Rx: -.58, Ry: .66, Rz: -.02, Rax: -.55, Ray: .15, Raz: -.8, Rex: 0, Rey: -1, Rez: 0,
    Lx: .52, Ly: .58, Lz: -.10, Lax: .4, Lay: .1, Laz: -.9, elbowR: .8, elbowL: .9,
  }), slideAmount(progress));
  return out;
}
