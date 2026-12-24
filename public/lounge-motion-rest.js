// ท่านั่งตามชนิดที่นั่ง และท่าในน้ำ · ค่าความสูงเป็นเมตรของฉาก แปลงเป็นหน่วยโมเดลที่นี่ที่เดียว
import { P, blend, clamp, makePose, mix, poseOf, smooth, TALLER } from './lounge-motion-pose.js';

const TAU = Math.PI * 2, SCALE = .72, ROOT_HIP = .45; // ROOT_HIP = SEAT_HIP: lounge.js เลื่อนรากให้สะโพกตรงเบาะ
const DEFAULT_HEIGHT = { sofa: .5, chair: .5, bench: .46, beanbag: .4, hammock: .5, floor: .11 };
export const SEAT_KINDS = Object.keys(DEFAULT_HEIGHT);

// มือคว่ำพักบนหน้าขา · แกนมือขวางลำตัว นิ้วจึงชี้ตามปลายแขน ถ้าให้แกนชี้หน้าแบบถืออาวุธ ข้อมือจะพับเกือบ 90 องศา
const lap = (more) => ({
  Rx: -.25, Ry: .65, Rz: .32, Rax: 1, Ray: .1, Raz: .15, Lx: .25, Ly: .65, Lz: .32, Lax: -1, Lay: .1, Laz: .15,
  elbowR: .5, elbowL: .5, ...more,
});
// เท้าวัดจากพื้นใต้ที่นั่ง · hang = ห้อยจากระดับสะโพกเมื่อขาไม่ถึงพื้น · on = วางบนเบาะ จึงไม่ขึ้นกับว่าเบาะสูงแค่ไหน
const SEATS = {
  // โซฟา: เบาะลึกกว่าช่วงขา จึงเอนพิงพนักแล้วเหยียดขาบนเบาะ ไขว้ข้อเท้านิด ๆ มือข้างหนึ่งวางบนเบาะข้างตัว
  sofa: { on: 0, v: lap({ pz: -.04, py: .0, ppitch: -.20, cpitch: -.02, hpitch: .02, lx: .11, ly: .505, lz: .47, lpitch: -1.02, lyaw: .22, rx: -.10, ry: .525, rz: .45, rpitch: -.92, ryaw: -.12, knee: .10, Rx: -.44, Ry: .53, Rz: .06, Raz: .3, Lz: .30 }) },
  chair: { hang: .30, v: lap({ py: .01, ppitch: -.05, cpitch: .02, lx: .13, lz: .36, lpitch: -.03, rx: -.13, rz: .36, rpitch: -.03, knee: .05 }) },
  // ม้านั่ง: โน้มหน้านิดเดียว มือวางบนเข่า
  bench: { hang: .34, v: lap({ py: .0, pz: .03, ppitch: .02, cpitch: .08, hpitch: .02, lx: .17, lz: .34, lpitch: .0, lyaw: .22, rx: -.17, rz: .31, rpitch: .10, ryaw: -.22, knee: .22, Rx: -.27, Ry: .63, Rz: .44, Lx: .27, Ly: .64, Lz: .43 }) },
  // บีนแบ็ก: จมแอ่ง เอนมาก ขาพาดขอบหน้าของถุง
  beanbag: { on: 0, v: lap({ py: -.05, pz: -.06, ppitch: -.44, cpitch: .06, hpitch: -.04, lx: .15, ly: .44, lz: .43, lpitch: -.62, lyaw: .25, rx: -.15, ry: .46, rz: .40, rpitch: -.55, ryaw: -.25, knee: .30, Rx: -.28, Ry: .60, Rz: .18, Lx: .27, Ly: .60, Lz: .20 }) },
  // เปล: นอนตะแคงหลังตามผ้า ไขว้ข้อเท้า มือหนุนท้ายทอยหนึ่งข้าง
  hammock: { lie: true, v: { py: -.02, pz: .0, ppitch: -1.02, cpitch: .18, hpitch: -.34, hroll: .06, lx: .06, lz: .56, lpitch: -.95, rx: -.05, rz: .57, rpitch: -.90, knee: .06, Rx: -.20, Ry: 1.38, Rz: -.62, Rax: -.77, Ray: .49, Raz: -.41, Lx: .10, Ly: .82, Lz: .06, Lax: .84, Lay: -.14, Laz: .52, elbowR: 1.8, elbowL: 1.1 } },
  // นั่งพื้น: ขัดสมาธิ หลังยืด มือพักบนเข่า
  floor: { on: .472, v: lap({ py: -.05, ppitch: -.06, cpitch: .10, hpitch: .02, lx: -.10, ly: .035, lz: .25, lpitch: .35, lyaw: -1.25, rx: .12, ry: .0, rz: .33, rpitch: .35, ryaw: 1.25, knee: 1.9, Rx: -.27, Ry: .53, Rz: .34, Lx: .27, Ly: .55, Lz: .34 }) },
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
export function seatPose(kind, time, { height, seed = 0 } = {}) {
  const s = seats[kind] ?? seats.chair;
  sit.set(s.pose);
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
    sit[P.ly] = .56 + .012 * breath; sit[P.ry] = .62 + .012 * breath;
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
  const v = settle(poseOf({ py: -.43, pz: -.18, ppitch: -1.40, cpitch: .30, hpitch: -.98, lx: .15, ly: .02, lz: .45, lpitch: -1.15, lyaw: .25, rx: -.14, ry: .0, rz: .30, rpitch: .0, knee: .15, ryaw: -.1,
    Rx: -.34, Ry: .16, Rz: -1.02, Rax: .7, Ray: .1, Raz: -.6, Lx: .14, Ly: .36, Lz: -.50, Lax: -.8, Lay: .2, Laz: .3, elbowR: 1.6, elbowL: 1.4 }));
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
