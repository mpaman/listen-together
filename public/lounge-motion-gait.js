// เดินกับวิ่งคำนวณจากการวางเท้า ไม่ใช่เล่นคลิปวน
// ลำดับหนึ่งก้าว: แตะส้น (contact) → รับน้ำหนัก (down) → ขาสวน (passing) → ดีดปลายเท้า (up)
// เท้าที่รับน้ำหนักถอยหลังเร็วเท่าที่ตัวเคลื่อนไปข้างหน้า จึงดูเหยียบพื้นจริงแม้ปรับความเร็ว
import { P, blend, clamp, mix, smooth, poseOf, makePose } from './lounge-motion-pose.js';

const TAU = Math.PI * 2;
const METRES = 3 / .72; // speed 1 = 3 ม./วิ แปลงเป็นหน่วยก่อนย่อโมเดล
// ตัวหัวโตขาสั้น ถ้าให้เท้าตรงพื้นเต็มร้อยจะซอยเท้าถี่เกินคน ยอมให้ลื่น 12% ซึ่งมองไม่เห็นที่ระยะกล้องเกม
const PLANT = .88;
export const BALL = .15; // ระยะจากข้อเท้าถึงอุ้งเท้า
const HEEL = .09;
export const ANKLE_H = .145;

export function gaitShape(speed) {
  const pace = clamp(speed / 1), run = smooth((speed - 1.05) / .5);
  const reach = .5 + .5 * pace;
  const front = mix(.43, .46, run) * reach, rear = mix(.40, .52, run) * reach;
  const duty = mix(mix(.60, .47, pace), .35, run);
  return { pace, run, front, rear, duty, rate: speed * METRES * PLANT * duty / (front + rear) };
}

// ข้อเท้าเมื่อเท้าเอียง: ปลายเท้าจิก = หมุนรอบอุ้งเท้า · เชิดปลาย = หมุนรอบส้น
function ankleAt(ball, pitch, out) {
  const c = Math.cos(pitch), n = Math.sin(pitch);
  if (pitch >= 0) {
    out.z = ball - BALL * c + ANKLE_H * n;
    out.y = BALL * n + ANKLE_H * c - ANKLE_H;
  } else {
    const heel = ball - BALL - HEEL;
    out.z = heel + HEEL * c + ANKLE_H * n;
    out.y = ANKLE_H * c - HEEL * n - ANKLE_H;
  }
  out.pitch = pitch;
  return out;
}

const STRIKE = -.30;
export function footAt(phase, shape, out = {}) {
  const u = phase - Math.floor(phase);
  const { front, rear, duty, run, pace } = shape;
  const toeOff = mix(.45, .95, pace);
  const strike = STRIKE * pace * (1 - .45 * run);
  if (u < duty) {
    const t = u / duty;
    const roll = strike * (1 - smooth(t / .22)) + toeOff * smooth((t - .52) / .48) * (t > .52 ? 1 : 0);
    out.contact = true;
    return ankleAt(mix(front, -rear, t), roll, out);
  }
  const t = (u - duty) / (1 - duty);
  out.contact = false;
  const a = ankleAt(-rear, toeOff, {}), b = ankleAt(front, strike, {});
  // ออกและเข้าด้วยความเร็วเท่าช่วงเหยียบ ปลายขาจึงมีจังหวะเหวี่ยงแล้วดึงกลับก่อนแตะพื้น
  const slope = -(front + rear) / duty * (1 - duty) * .55;
  const t2 = t * t, t3 = t2 * t;
  out.z = (2 * t3 - 3 * t2 + 1) * a.z + (t3 - 2 * t2 + t) * slope + (3 * t2 - 2 * t3) * b.z + (t3 - t2) * slope;
  const lift = mix(.05 + .05 * pace, .25, run);
  out.y = mix(a.y, b.y, smooth(t * 1.25)) + lift * Math.sin(Math.PI * Math.pow(t, .72)) ** 1.25;
  // วิ่ง: ส้นตวัดขึ้นหลังพ้นพื้น แล้วพลิกปลายเท้ารอแตะ
  const flick = run * .55 * Math.sin(Math.PI * clamp(t / .55));
  out.pitch = mix(toeOff, strike, smooth(t * 1.12)) + flick;
  return out;
}

const foot = {};
function placeFoot(out, at, phase, shape, side, travel) {
  footAt(phase, shape, foot);
  const width = mix(.135, .105, shape.run);
  out[at] = side * width + foot.z * travel.x;
  out[at + 1] = foot.y;
  out[at + 2] = foot.z * travel.z + .02;
  out[at + 3] = foot.pitch * travel.z;
  out[at + 4] = side * mix(.10, .04, shape.run) + travel.turn * .8;
}

// จุดกำมือของแขนที่แกว่งจากไหล่: ศอกตามหลังต้นแขนเล็กน้อย (overlap)
export function swingArm(out, at, side, swing, bend, spread, yaw = 0) {
  const upper = .286, fore = .309 + .16;
  const sx = side * .212 * Math.cos(yaw), sz = -side * .212 * Math.sin(yaw);
  const cu = Math.cos(spread);
  out[at] = sx + side * (upper * Math.sin(spread) + fore * Math.sin(spread * .55));
  out[at + 1] = 1.09 - upper * Math.cos(swing) * cu - fore * Math.cos(swing + bend);
  out[at + 2] = sz + upper * Math.sin(swing) * cu + fore * Math.sin(swing + bend);
  // นิ้วโป้งนำทิศแขนท่อนล่าง มือจึงหันเข้าหาตัว
  out[at + 3] = side * -.12;
  out[at + 4] = Math.sin(swing + bend);
  out[at + 5] = Math.cos(swing + bend) + .001;
}

export function gaitPose(phase, shape, travel, out) {
  const { run, pace } = shape, a = phase * TAU;
  const mid = shape.duty / 2;
  const wave = Math.cos(a), side = Math.sin(a);
  const forward = Math.abs(travel.z);
  out.fill(0);
  placeFoot(out, P.lx, phase, shape, 1, travel);
  placeFoot(out, P.rx, phase + .5, shape, -1, travel);
  // เดิน: สูงสุดตอนยืนขาเดียว · วิ่ง: ต่ำสุดตอนขารับน้ำหนัก สูงสุดตอนลอยทั้งสองเท้า
  const beat = Math.cos((phase - mid) * 2 * TAU);
  out[P.py] = -.045 * pace - .028 * run + beat * mix(.024 * pace, -.052, run);
  out[P.px] = side * mix(.030, .014, run) * (.4 + .6 * pace);
  out[P.pz] = .02 * run + .012 * Math.cos((phase - .05) * 2 * TAU) * pace;
  const twist = -mix(.17, .24, run) * wave * forward * (.35 + .65 * pace);
  out[P.pyaw] = twist + travel.turn;
  out[P.ppitch] = mix(.035 * pace, .15, run) * travel.z;
  out[P.proll] = side * mix(.075, .06, run) * pace - travel.x * .05 * pace;
  // ไหล่สวนสะโพกและตามหลังเล็กน้อย
  const chest = mix(.15, .25, run) * Math.cos(a - .28) * forward * (.35 + .65 * pace);
  out[P.cyaw] = chest - out[P.pyaw];
  out[P.cpitch] = mix(.03, .13, run) * travel.z + .02 * Math.cos((phase - .1) * 2 * TAU) * pace;
  out[P.croll] = -out[P.proll] * 1.35;
  out[P.hyaw] = chest * .18;
  out[P.hpitch] = mix(.02, .07, run) * travel.z + .025 * Math.cos((phase - .16) * 2 * TAU) * pace;
  out[P.hroll] = -side * .025 * pace;
  for (const [at, s, wavePhase] of [[P.Rx, -1, a - .18], [P.Lx, 1, a - .18 + Math.PI]]) {
    const w = Math.cos(wavePhase), late = Math.cos(wavePhase - .5);
    // ตอนวิ่งมือหน้าขึ้นแค่ระดับอก หัวโตแบบนี้ถ้าแกว่งสูงกว่านั้นมือจะบังหน้า
    const swing = mix(.06 + .42 * w * (.4 + .6 * pace), -.06 + .70 * w, run);
    const bend = mix(.22 + .20 * pace + .20 * late, 1.40 + .12 * late, run);
    swingArm(out, at, s, swing, bend, mix(.40, .36, run), chest);
  }
  out[P.elbowR] = out[P.elbowL] = mix(.35, .55, run);
  return out;
}

// สถานะการก้าวของแต่ละคน: เก็บจังหวะ ทิศ และแรงเฉื่อยลำตัว
export function createGait() {
  let phase = Math.random();
  const travel = { x: 0, z: 1, turn: 0 };
  const pose = makePose();
  let shape = gaitShape(0);
  return {
    // local = ทิศเดินเทียบหน้าตัว (null = เดินไปข้างหน้า)
    step(dt, speed, local) {
      shape = gaitShape(speed);
      phase = (phase + shape.rate * dt) % 1;
      const k = 1 - Math.exp(-dt * 12);
      const x = local?.x ?? 0, z = local?.z ?? 1;
      travel.x += (x - travel.x) * k;
      travel.z += (z - travel.z) * k;
      // เดินข้าง/ถอย: สะโพกหันตามทิศได้บางส่วน อกยังมองเป้า
      const back = travel.z < -.25;
      const want = Math.atan2(back ? -travel.x : travel.x, Math.abs(travel.z) + .35) * .55;
      travel.turn += (want - travel.turn) * k;
      return gaitPose(phase, shape, travel, pose);
    },
    shape: () => shape,
    phase: () => phase,
  };
}

// ---------- ยืน ลอย และลงพื้น ----------
const REST = poseOf({});
const idle = makePose();
// เสื้อกว้าง .29 แขนหนา .08 มือจึงต้องห่างกลางตัวราว .47 ถึงเห็นช่องว่างระหว่างแขนกับเสื้อ
const ARM_REST = .50;
export function idlePose(time, seed = 0, alert = 0) {
  idle.set(REST);
  const t = time + seed * 7;
  const breath = Math.sin(t * 1.7);
  // ถ่ายน้ำหนักซ้ายขวาช้า ๆ เท้าอยู่ที่เดิม เข่าฝั่งที่พักจึงหย่อนเอง
  const shift = Math.tanh(Math.sin(t * .42) * 2.2) * (1 - .7 * alert);
  idle[P.px] = shift * .038;
  idle[P.py] = -.012 - .010 * Math.abs(shift) + .004 * breath - .05 * alert;
  idle[P.proll] = shift * .055;
  idle[P.pyaw] = shift * -.05;
  idle[P.croll] = shift * -.075;
  idle[P.cyaw] = shift * .06 + .02 * Math.sin(t * .6);
  idle[P.cpitch] = .015 - .022 * breath + .06 * alert;
  idle[P.hyaw] = .13 * Math.sin(t * .31) * Math.max(0, Math.sin(t * .17)) * (1 - alert);
  idle[P.hpitch] = -.01 + .012 * Math.sin(t * 1.7 - .6);
  idle[P.hroll] = shift * .02;
  for (const [at, side] of [[P.Rx, -1], [P.Lx, 1]]) {
    swingArm(idle, at, side, .04 + .02 * Math.sin(t * .85 + side), .26 + .03 * breath + .3 * alert, ARM_REST + .012 * breath);
    idle[at] += shift * .03;
  }
  idle[P.elbowR] = idle[P.elbowL] = .75; // ศอกชี้ออกข้าง ไม่หนีบเอว
  return idle;
}

const jump = makePose();
// up: +1 พุ่งขึ้น · 0 ยอด · -1 ร่วง — งอเข่าเก็บที่ยอด แล้วเหยียดขาหาพื้นก่อนแตะ
export function airPose(up, moving = 0, time = 0) {
  jump.set(REST);
  const rise = smooth(up / .55), fall = smooth(-up / .6), tuck = 1 - Math.max(rise, fall);
  const flutter = Math.sin(time * 9) * fall;
  jump[P.py] = .02 * rise + .03 * tuck;
  jump[P.ppitch] = .10 * rise + .05 * tuck - .05 * fall;
  jump[P.cpitch] = -.13 * rise + .17 * tuck + .10 * fall;
  jump[P.pyaw] = -.16; jump[P.cyaw] = .18;
  jump[P.hpitch] = -.12 * rise + .08 * tuck + .16 * fall;
  // เข่านำข้างหนึ่ง อีกข้างทอดหลัง ไม่กระโดดขาคู่แข็ง ๆ
  jump[P.lx] = .13; jump[P.ly] = .30 * rise + .34 * tuck + .10 * fall; jump[P.lz] = .20 * rise + .25 * tuck + .13 * fall + .1 * moving;
  jump[P.lpitch] = .35 * rise + .12 * tuck - .06 * fall; jump[P.lyaw] = .06;
  jump[P.rx] = -.14; jump[P.ry] = .03 * rise + .23 * tuck + .02 * fall; jump[P.rz] = -.16 * rise - .20 * tuck - .06 * fall - .12 * moving;
  jump[P.rpitch] = 1.0 * rise + .85 * tuck + .22 * fall; jump[P.ryaw] = -.08;
  for (const [at, side] of [[P.Rx, -1], [P.Lx, 1]]) {
    const swing = (side > 0 ? 1.35 : .75) * rise + .35 * tuck + (.25 + .12 * flutter) * fall;
    swingArm(jump, at, side, swing, .55 + .35 * tuck, .45 + .35 * tuck + (.82 + .10 * flutter * side) * fall);
  }
  jump[P.elbowR] = jump[P.elbowL] = .8;
  return jump;
}

const low = makePose();
// ย่อง: ย่อเข่าต่ำ หลังโน้ม เงยหน้ามองทาง ยกเท้าสูงแล้ววางเบา มือยกอยู่หน้าอก · busy = มือถือของอยู่
export function addSneak(out, k, phase, moving, time, busy) {
  if (k <= .001) return out;
  low.set(out);
  const step = Math.cos(phase * TAU) * moving, breath = Math.sin(time * 1.5);
  low[P.py] = -.29 + .022 * Math.cos(phase * 2 * TAU) * moving + .006 * breath;
  low[P.pz] = -.07;
  low[P.ppitch] = .34; low[P.cpitch] = .30 + .02 * breath; low[P.hpitch] = -.03; // หัวเทียบโลก สายตาจึงมองตรงแม้หลังโน้ม
  low[P.pyaw] *= 1.3; low[P.croll] += .05 * step;
  // เท้ากว้างขึ้นให้เข่ากางรับน้ำหนัก และยกสูงกว่าเดินปกติ
  low[P.lx] = .20 + (low[P.lx] - .165) * .5; low[P.rx] = -.20 + (low[P.rx] + .165) * .5;
  low[P.ly] *= 1.7; low[P.ry] *= 1.7;
  if (moving < .5) { low[P.lz] += .10 * (1 - 2 * moving); low[P.rz] -= .10 * (1 - 2 * moving); }
  low[P.knee] += .20;
  if (busy) for (const at of [P.Rx, P.Lx]) low[at + 1] -= .22;
  else for (const [at, side] of [[P.Rx, -1], [P.Lx, 1]]) {
    const reach = side * step;
    low[at] = side * (.27 + .03 * reach); low[at + 1] = .64 + .05 * reach + .01 * breath; low[at + 2] = .40 + .09 * reach;
    low[at + 3] = side * -.45; low[at + 4] = .55; low[at + 5] = .70;
  }
  low[P.elbowR] = low[P.elbowL] = .9;
  return blend(out, low, k);
}

const crouch = makePose();
// ย่อรับแรงด้วยเข่าและสะโพก (k = ความลึก) ใช้ตอนลงพื้นแทนการบีบทั้งโมเดล
export function addLanding(out, k) {
  if (k <= .001) return out;
  crouch.set(out);
  crouch[P.py] -= .20; crouch[P.pz] -= .05;
  crouch[P.ppitch] += .28; crouch[P.cpitch] += .22; crouch[P.hpitch] += .20;
  crouch[P.lx] += .03; crouch[P.rx] -= .03; crouch[P.knee] += .18;
  crouch[P.Ry] -= .16; crouch[P.Ly] -= .16; crouch[P.Rx] -= .07; crouch[P.Lx] += .07;
  return blend(out, crouch, k);
}
