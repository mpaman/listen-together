// ท่านั่งตามชนิดที่นั่ง และท่าในน้ำ · ค่าความสูงเป็นเมตรของฉาก แปลงเป็นหน่วยโมเดลที่นี่ที่เดียว
import { P, blend, clamp, makePose, mix, poseOf, smooth, TALLER } from './lounge-motion-pose.js';

const TAU = Math.PI * 2, SCALE = .72, ROOT_HIP = .45; // ROOT_HIP = SEAT_HIP: lounge.js เลื่อนรากให้สะโพกตรงเบาะ
const DEFAULT_HEIGHT = { sofa: .5, chair: .5, bench: .46, beanbag: .4, hammock: .5, floor: .11 };
export const SEAT_KINDS = Object.keys(DEFAULT_HEIGHT);

// เก็บระยะก่อนผ่อนความเร็ว กดกลับกลางทางจึงเดินย้อนตามท่าเดิมและจบตรงเวลาแม้เฟรมเรตต่างกัน
export function createRestMotion() {
  let sit = 0, lie = 0;
  const state = { sitK: 0, lieK: 0 };
  return (dt, seated, lying) => {
    sit = clamp(sit + (seated ? dt : -dt) / .48);
    lie = clamp(lie + (lying ? dt : -dt) / .62);
    state.sitK = smooth(sit);
    state.lieK = smooth(lie);
    return state;
  };
}

// มือคว่ำพักบนหน้าขา · แกนมือขวางลำตัว นิ้วจึงชี้ตามปลายแขน ถ้าให้แกนชี้หน้าแบบถืออาวุธ ข้อมือจะพับเกือบ 90 องศา
const lap = (more) => ({
  Rx: -.25, Ry: .626, Rz: .32, Rax: 1, Ray: .1, Raz: .15, Lx: .25, Ly: .626, Lz: .32, Lax: -1, Lay: .1, Laz: .15,
  elbowR: .5, elbowL: .5, ...more,
});
// เท้าวัดจากพื้นใต้ที่นั่ง · hang = ห้อยจากระดับสะโพกเมื่อขาไม่ถึงพื้น · on = วางบนเบาะ จึงไม่ขึ้นกับว่าเบาะสูงแค่ไหน
const SEATS = {
  // โซฟา: เบาะลึกกว่าช่วงขา จึงเอนพิงพนักแล้วเหยียดขาบนเบาะ มือข้างหนึ่งวางบนเบาะข้างตัว
  sofa: { lift: .105, on: 0, v: lap({ pz: -.04, py: .0, ppitch: -.20, cpitch: -.02, hpitch: .02, lx: .135, ly: .62, lz: .57, lpitch: -.87, lyaw: .12, rx: -.135, ry: .62, rz: .56, rpitch: -.82, ryaw: -.12, knee: .12, kneeUp: .82, Rx: -.44, Ry: .53, Rz: .06, Raz: .3, Ly: .708, Lz: .28 }) },
  chair: { hang: .30, v: lap({ py: .01, ppitch: -.05, cpitch: .02, lx: .13, lz: .36, lpitch: -.03, rx: -.13, rz: .36, rpitch: -.03, knee: .05 }) },
  // ม้านั่ง: โน้มหน้านิดเดียว มือวางบนเข่า
  bench: { hang: .34, v: lap({ py: .0, pz: .03, ppitch: .02, cpitch: .08, hpitch: .02, lx: .17, lz: .34, lpitch: .0, lyaw: .22, rx: -.17, rz: .31, rpitch: .10, ryaw: -.22, knee: .10, Rx: -.235, Ry: .635, Rz: .43, Lx: .235, Ly: .636, Lz: .43 }) },
  // บีนแบ็ก: จมแอ่ง เอนมาก ขาพาดขอบหน้าของถุง
  beanbag: { lift: .10, on: 0, v: lap({ py: -.05, pz: -.06, ppitch: -.44, cpitch: .06, hpitch: -.04, lx: .14, ly: .59, lz: .525, lpitch: -.63, lyaw: .15, rx: -.14, ry: .58, rz: .52, rpitch: -.56, ryaw: -.15, knee: .22, kneeUp: .76, Rx: -.29, Ry: .66, Rz: .185, Lx: .29, Ly: .66, Lz: .20 }) },
  // เปล: เอนหลังตามผ้า พักมือบนตัก ไม่ต้องเหวี่ยงศอกผ่านหัวตอนลุก
  hammock: { lift: .055, lie: true, v: lap({ py: -.02, pz: .0, ppitch: -1.02, cpitch: .18, hpitch: -.34, hroll: .06, lx: .12, lz: .51, lpitch: -.95, rx: -.125, rz: .52, rpitch: -.90, knee: .10, kneeUp: .92, Rx: -.27, Ry: .70, Rz: .02, Lx: .235, Ly: .72, Lz: .01 }) },
  // นั่งพื้น: ขัดสมาธิ หลังยืด มือพักบนเข่า
  floor: { on: .472, v: lap({ py: -.05, ppitch: -.06, cpitch: .10, hpitch: .02, lx: -.10, ly: .07, lz: .25, lpitch: .12, lyaw: -1.25, rx: .12, ry: .045, rz: .33, rpitch: .13, ryaw: 1.25, knee: 1.9, Rx: -.27, Ry: .53, Rz: .34, Lx: .27, Ly: .55, Lz: .34 }) },
};
// ท่าพวกนี้วางไว้ตอนขาสั้นกว่านี้ ลดตัวกับมือลงเท่าที่ขายาวขึ้น ก้นจึงแตะเบาะที่เดิม
function settle(pose) {
  for (const at of [P.py, P.Ry, P.Ly]) pose[at] -= TALLER;
  return pose;
}
const seats = Object.fromEntries(Object.entries(SEATS).map(([kind, s]) => [kind, { ...s, pose: settle(poseOf(s.v)) }]));
const sit = makePose();

// พื้นอยู่สูงหรือต่ำกว่าระดับรากเท่าไร (หน่วยโมเดล)
export const seatGround = (kind, height) => (ROOT_HIP - (height ?? DEFAULT_HEIGHT[kind] ?? .5)) / SCALE;
export function seatPose(kind, time, { height, seed = 0, fullSkirt = false } = {}) {
  const s = seats[kind] ?? seats.chair;
  sit.set(s.pose);
  // ชุดยาวมีผ้าพาดเหนือหน้าขา แต่บนโซฟามือขวายันเบาะโดยตรง
  if (fullSkirt) {
    const lift = s.lift ?? .026;
    if (kind !== 'sofa') sit[P.Ry] += lift;
    sit[P.Ly] += lift;
  }
  const ground = seatGround(kind, height), t = time + seed * 5, breath = Math.sin(t * 1.5);
  if (s.hang !== undefined) {
    // แกว่งปลายเท้าเบา ๆ เมื่อขาลอยจากพื้น ถ้าถึงพื้นก็วางให้เต็มเท้า
    const free = Math.max(ground, s.hang), loose = smooth((free - ground - .02) / .1);
    const swing = Math.sin(t * 1.3) * loose;
    sit[P.ly] = free + .015 * swing; sit[P.ry] = free - .015 * swing;
    sit[P.lz] += .045 * swing; sit[P.rz] -= .045 * swing;
    sit[P.lpitch] += .22 * loose + .10 * swing; sit[P.rpitch] += .22 * loose - .10 * swing;
  } else if (s.lie) {
    const sway = Math.sin(t * .9);
    sit[P.ly] = .61 + .012 * breath; sit[P.ry] = .625 + .012 * breath;
    sit[P.proll] = .04 * sway;
  } else {
    const base = s.on ?? ground;
    sit[P.ly] += base; sit[P.ry] += base;
  }
  sit[P.cpitch] -= .018 * breath;
  sit[P.hyaw] += .16 * Math.sin(t * .37) * Math.max(0, Math.sin(t * .21));
  sit[P.hpitch] += .015 * Math.sin(t * 1.5 - .7);
  return sit;
}

export const lyingPose = (() => {
  // นอนหงายบนพื้น รากอยู่ที่พื้นเหมือนตอนยืน
  const v = settle(poseOf({ py: -.43, pz: -.18, ppitch: -1.50, cpitch: .025, hpitch: -1.26, lx: .16, ly: .03, lz: .49, lpitch: -1.15, lyaw: .25, rx: -.15, ry: .02, rz: .43, rpitch: -.94, knee: .18, kneeUp: 1, ryaw: -.18,
    Rx: -.46, Ry: .035, Rz: -.16, Rax: 1, Ray: -.12, Raz: .20, Lx: .43, Ly: .045, Lz: -.17, Lax: -1, Lay: .1, Laz: .2, elbowR: 1, elbowL: 1 }));
  const out = makePose();
  return (time) => {
    out.set(v);
    out[P.cpitch] -= .02 * Math.sin(time * 1.4); out[P.Ly] += .012 * Math.sin(time * 1.4);
    out[P.hyaw] = .10 * Math.sin(time * .4);
    return out;
  };
})();

// ---------- น้ำ ----------
// รากอยู่ที่ระดับเท้าตอนลอยตัวตั้ง · จุดหมุนอยู่ที่อก ตัวจึงราบลงโดยศีรษะยังอยู่แถวผิวน้ำ
export const SWIM_PIVOT = .95 * SCALE;
const water = makePose(), under = makePose(), base = poseOf({ elbowR: 1, elbowL: 1 });

export function createSwim() {
  let phase = 0, go = 0, tilt = 0, deep = 0;
  const state = { pitch: 0, roll: 0, bob: 0, pose: water };
  return {
    state,
    step(dt, { mode, speed = 0, air = 0, lean = 0 }) {
      const ease = (a, b, r) => a + (b - a) * (1 - Math.exp(-dt * r));
      go = ease(go, smooth(speed / .35), 5);
      deep = ease(deep, mode === 'dive' ? 1 : 0, 5);
      tilt = ease(tilt, clamp(air ?? 0, -1, 1), 5);
      const kick = deep > .5;
      phase = (phase + dt * (kick ? mix(.45, .85, go) : mix(.75, .55 + .32 * Math.min(1.6, speed), go))) % 1;
      // ผสมสองท่าตามความลึก มุดลงหรือโผล่ขึ้นแล้วแขนขาจึงไม่กระโดด
      if (deep < .999) surfacePose(water, phase, go);
      if (deep >= .999) divePose(water, phase, go);
      else if (deep > .001) { divePose(under, phase, go); blend(water, under, smooth(deep)); }
      state.pitch = mix(mix(.22, 1.36, go), mix(.75, 1.45, go) - tilt * .85, deep);
      state.roll = mix(.36 * go * Math.sin(phase * TAU), 0, deep) - lean * .35;
      state.bob = mix(.025 * Math.sin(phase * TAU * 2), .02 * Math.sin(phase * TAU) + .11 * (1 - deep), go); // ว่ายผิวน้ำยกอกขึ้น หน้าจึงพ้นน้ำ
      // เงยหน้าขึ้นจากน้ำตอนว่ายท่าวัดวา มองทางไปตอนดำ
      water[P.hpitch] = -state.pitch * mix(.92, .62, deep);
      water[P.hroll] = -state.roll * .5;
      return state;
    },
  };
}
function putArm(out, side, x, y, z, ax, ay, az) {
  const at = side < 0 ? P.Rx : P.Lx;
  out[at] = side * x; out[at + 1] = y; out[at + 2] = z;
  out[at + 3] = side * ax; out[at + 4] = ay; out[at + 5] = az;
}
// ลอยตัว: พุ้ยน้ำหน้าอก ขาถีบวนสลับ · ว่าย: ฟรีสไตล์ แขนกวาดลงใต้ตัวแล้วยกศอกคืน
function surfacePose(out, phase, go) {
  out.set(base);
  const a = phase * TAU;
  for (const side of [-1, 1]) {
    const p = a + (side > 0 ? Math.PI : 0), scull = Math.sin(a * 2 + side * .3);
    const tread = [.36 + .13 * scull, .80 + .04 * Math.cos(a * 2), .30];
    // แกนลำตัว: +y = ไปข้างหน้าเมื่อนอนราบ · +z = ลงน้ำ
    const reach = Math.cos(p), depth = Math.sin(p);
    const crawl = [.25 + .10 * Math.max(0, -depth), 1.10 + .52 * reach, depth > 0 ? .42 * depth : .30 * depth];
    putArm(out, side, mix(tread[0], crawl[0], go), mix(tread[1], crawl[1], go), mix(tread[2], crawl[2], go), -.2, mix(.1, .5, go), mix(1, .8, go));
    const at = side < 0 ? P.rx : P.lx, flutter = Math.sin(a * 3 + (side > 0 ? Math.PI : 0)), cycle = a * 2 + (side > 0 ? Math.PI : 0);
    out[at] = side * mix(.17 + .05 * Math.cos(cycle), .10, go);
    out[at + 1] = mix(.15 + .08 * Math.sin(cycle), .03, go);
    out[at + 2] = mix(.08 + .13 * Math.cos(cycle), .12 * flutter, go);
    out[at + 3] = mix(.55 + .3 * Math.sin(cycle), 1.15 + .25 * flutter, go);
  }
  out[P.knee] = .25 * (1 - go);
  out[P.cyaw] = go * .20 * Math.sin(a);
  out[P.pyaw] = go * -.12 * Math.sin(a);
}
// ดำน้ำ: กวาดสองแขนจากเหนือหัวลงข้างตัว แล้วถีบขาคู่พร้อมเก็บแขนให้ลื่น
function divePose(out, phase, go) {
  out.set(base);
  const pull = smooth(phase / .34) * (1 - smooth((phase - .52) / .26));
  const tuck = smooth((phase - .34) / .24) * (1 - smooth((phase - .60) / .16));
  const wave = Math.sin(phase * TAU);
  for (const side of [-1, 1]) {
    const open = Math.sin(Math.PI * pull);
    const x = mix(.40, mix(.10, .26, pull) + .30 * open, go), y = mix(.84 + .06 * wave, 1.58 - .92 * pull, go), z = mix(.30, .10 + .16 * open, go);
    putArm(out, side, x, y, z, -.3, mix(.1, .8, go), .7);
    const at = side < 0 ? P.rx : P.lx;
    out[at] = side * (.10 + .16 * tuck);
    out[at + 1] = .03 + .20 * tuck * go + .06 * (1 - go) * (1 + side * wave);
    out[at + 2] = -.05 - .06 * wave * side * (1 - go) - .05 * tuck;
    out[at + 3] = 1.2 - .5 * tuck;
  }
  out[P.knee] = .5 * tuck;
  out[P.cpitch] = -.10 * (1 - pull) * go; out[P.ppitch] = .10 * wave * go;
}
