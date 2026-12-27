// จังหวะบินชุดเดียวคุมทั้งปีกและลำตัว: กดปีกลง = ตัวถูกยกขึ้นจริง ไม่ใช่ปีกโบกอยู่บนตัวที่นิ่ง
// อ้างอิงการบินของนก: ช่วงกดสั้นและแรงกว่าช่วงยก · ช่วงยกงอข้อปีกลดแรงต้าน · ปลายปีกตามหลังโคน
// ออกตัวกวาดกว้างและถี่สุดแล้วลดลงทีละจังหวะ · บินช้าตัวตั้ง บินเร็วตัวราบ · เลี้ยวด้วยแรงกดสองข้างไม่เท่ากัน
import { P, blend, clamp, makePose, mix, poseOf, smooth, smoother, spring, springState } from './lounge-motion-pose.js';
import { swingArm } from './lounge-motion-gait.js';

const TAU = Math.PI * 2;
export const DOWN = .40; // สัดส่วนช่วงกดปีกในหนึ่งรอบ

// มุมโคนปีก: +1 = สูงสุด · -1 = ต่ำสุด
export function elevation(phase) {
  const u = phase - Math.floor(phase);
  return u < DOWN ? Math.cos(Math.PI * u / DOWN) : -Math.cos(Math.PI * (u - DOWN) / (1 - DOWN));
}
// การงอข้อปีก 0..1: เริ่มงอตอนเพิ่งยก กางคืนก่อนกดครั้งต่อไป
export function wristFold(phase) {
  const u = phase - Math.floor(phase);
  if (u < DOWN) return 0;
  const t = (u - DOWN) / (1 - DOWN);
  return smooth(t / .34) * (1 - smooth((t - .56) / .40));
}
// แรงยก 0..1 สูงสุดในครึ่งแรกของช่วงกด
export function lift(phase) {
  const u = phase - Math.floor(phase);
  return u < DOWN ? Math.sin(Math.PI * Math.pow(u / DOWN, .75)) : 0;
}

const LAG = .085;
const wing = () => ({ stroke: 0, tip: 0, fold: 0, twist: 0, sweep: 0 });

// ปีกหนึ่งข้างจากจังหวะรวม · amp = มุมกวาด (เรเดียน)
export function wingAt(phase, { amp, base, effort }, out = wing()) {
  out.stroke = base + amp * elevation(phase);
  out.tip = base * .6 + amp * 1.16 * elevation(phase - LAG) - out.stroke;
  out.fold = wristFold(phase) * clamp(amp / .7) ;
  // กด = ขอบหน้าปีกคว่ำลงเพื่อดันลมไปหลัง ยก = เปิดขึ้นให้ลมลอด
  const u = phase - Math.floor(phase);
  out.twist = u < DOWN ? -.42 * lift(phase) * effort : .30 * Math.sin(Math.PI * (u - DOWN) / (1 - DOWN)) * effort;
  out.sweep = .22 * Math.sin(TAU * (phase - DOWN * .5)) * effort;
  return out;
}

// ---------- ท่าออกตัวเฉพาะปีก ----------
// แต่ละแบบเติมค่าของตัวเองลงใน state แล้วจบที่ค่าพักพอดี ลงพื้นกลางทางก็ไม่ค้าง
// beat = จังหวะโบก · lag/low = คู่ล่างตามหลังแค่ไหนและกวาดแค่ไหน
const REST = { wrap: 0, coil: 0, bloom: 1, spin: 0, burst2: 0 };
const TAKEOFF = {
  // ฟีนิกซ์หุบปีกก่อนกระพือพุ่งขึ้น ส่วนผีเสื้อคลี่เป็นสองจังหวะให้เห็นผลึกทีละคู่
  phoenix: { sec: 1.45, beat: .82, lag: .73, low: .92, at(t, s) {
    s.wrap = smooth(t / .18) * (1 - smooth((t - .2) / .28));
    s.burst2 = smooth((t - .24) / .12) * (1 - smooth((t - .36) / 1.04));
  } },
  lunaria: { sec: 1.7, beat: .92, lag: .80, low: .68, at(t, s) {
    s.bloom = smooth(t / 1.10);
    s.burst2 = Math.sin(Math.PI * clamp(t / 1.65)) ** 2;
  } },
  // นางฟ้า: ห่อปีกรอบตัวพร้อมหมุน แล้วระเบิดปีกทั้งสี่ออกพร้อมวงแสง
  seraph: { sec: 1.5, beat: .74, lag: .80, low: .78, at(t, s) {
    s.wrap = smooth(t / .16) * (1 - smooth((t - .42) / .20));
    s.spin = t >= .86 ? 0 : TAU * smoother(t / .86); // ครบรอบแล้วเท่ากับ 0 พอดี จึงไม่กระตุก
    s.burst2 = t < .52 ? 0 : 1 - smooth((t - .52) / .75);
  } },
  // ปีกดำ: หุบแน่นย่อตัวเหมือนเหยี่ยวก่อนโจน แล้วสะบัดกางครั้งเดียวพร้อมควันกระแทก
  raven: { sec: 1.1, beat: .94, at(t, s) {
    s.coil = smooth(t / .13) * (1 - smooth((t - .25) / .11));
    s.burst2 = t < .27 ? 0 : 1 - smooth((t - .27) / .8);
  } },
  // หงส์: คลี่ปีกบนแล้วขนหางตามมา คลื่นแสงแผ่ออกช้า ๆ
  aurora: { sec: 1.9, beat: .62, lag: .62, low: .90, at(t, s) {
    s.bloom = clamp(t / 1.25);
    s.burst2 = t < .30 ? 0 : 1 - smooth((t - .30) / 1.5);
  } },
};
const BARREL = .78;
// ปีกดำควงสว่านหนึ่งรอบทุกครั้งที่เริ่มพุ่งเต็มความเร็ว
function barrelRoll(state, dt, raven, fly) {
  if (state.cruise < .35) state.barrelReady = true;
  if (raven && fly && state.barrelReady && state.cruise > .80) { state.barrelReady = false; state.barrelAt = 0; }
  if (state.barrelAt === null) return;
  state.barrelAt += dt;
  state.barrel = state.barrelAt >= BARREL ? 0 : TAU * smoother(state.barrelAt / BARREL);
  if (state.barrelAt >= BARREL) state.barrelAt = null;
}
function takeOff(state, dt, kind, leaving) {
  if (state.kind !== kind) { state.kind = kind; state.launch = null; Object.assign(state, REST); }
  const plan = TAKEOFF[kind];
  if (!plan) return;
  if (leaving && state.launch === null) state.launch = 0;
  if (state.launch === null) return;
  state.launch += dt;
  plan.at(state.launch, state);
  if (state.launch >= plan.sec) { state.launch = null; Object.assign(state, REST); }
}

export function createFlight() {
  const state = {
    phase: .05, open: 0, power: 0, amp: 0, base: .12, rate: 2, effort: 0, brake: 0, pitch: 0, roll: 0,
    heave: 0, burst: 0, cruise: 0, glide: 0, on: 0, left: wing(), right: wing(), climb: 0,
    left2: wing(), right2: wing(), kind: null, launch: null, ...REST, barrel: 0, barrelAt: null, barrelReady: false,
  };
  const bob = springState();
  let airborne = false;
  let flare = 0;
  return {
    state,
    step(dt, { fly = false, glide = false, air = null, speed = 0, lean = 0, wing: worn = null }) {
      const flying = fly || glide, up = air ?? 0;
      if (flying && !airborne) { state.burst = fly ? 1 : .35; state.phase = .92; } // เริ่มจากปีกสูงสุดแล้วกดทันที
      if (!flying && airborne) flare = .55; // กางเบรกก่อนพับ
      const plan = TAKEOFF[worn];
      takeOff(state, dt, plan ? worn : null, fly && !airborne);
      airborne = flying;
      flare = Math.max(0, flare - dt);
      const ease = (key, target, rate) => { state[key] += (target - state[key]) * (1 - Math.exp(-dt * rate)); };
      ease('on', flying ? 1 : 0, flying ? 9 : 8);
      ease('open', flying || flare > .2 ? 1 : 0, flying ? 11 : 9);
      ease('brake', flare > .1 ? 1 : fly ? smooth((-up - .25) / .5) : 0, 12);
      ease('cruise', smooth((speed - .25) / 1.1), 4);
      ease('climb', smooth(up / .55), 7);
      ease('glide', glide && !fly ? 1 : fly ? smooth((-up - .12) / .35) * .75 : 0, 5);
      barrelRoll(state, dt, worn === 'raven', fly);
      state.burst *= Math.exp(-dt * 1.7);
      const work = (1 - state.glide) * state.on;
      // ออกตัว/ไต่ = กวาดกว้างและถี่ · ลอยนิ่ง = กลาง · พุ่งหน้า = จังหวะยาวขึ้น
      const amp = mix(.62, .52, state.cruise) + .26 * state.climb + .30 * state.burst;
      ease('amp', amp * work + .045 * state.glide * state.on + .5 * state.brake * (1 - state.on), 8);
      ease('rate', mix(2.15, 1.75, state.cruise) + .65 * state.climb + .75 * state.burst - .9 * state.glide, 6);
      ease('effort', work * (.7 + .3 * state.climb + .3 * state.burst), 8);
      ease('base', mix(.10, .20, state.glide) + .22 * state.brake, 7);
      state.phase = (state.phase + state.rate * (plan?.beat ?? 1) * dt) % 1; // ปีกใหญ่กว่าจึงโบกช้าและลึกกว่า
      ease('pitch', state.on * (mix(.20, .92, state.cruise) - .10 * state.climb + .10 * state.glide * state.cruise - .42 * state.brake), 5);
      ease('roll', -lean * .85 * state.on, 5);
      const bank = clamp(lean, -1, 1) * .24;
      wingAt(state.phase, { amp: state.amp * (1 + bank), base: state.base, effort: state.effort }, state.left);
      wingAt(state.phase, { amp: state.amp * (1 - bank), base: state.base, effort: state.effort }, state.right);
      if (plan?.low) {
        const amp2 = state.amp * plan.low, base2 = state.base * .5;
        wingAt(state.phase + plan.lag, { amp: amp2 * (1 + bank), base: base2, effort: state.effort }, state.left2);
        wingAt(state.phase + plan.lag, { amp: amp2 * (1 - bank), base: base2, effort: state.effort }, state.right2);
      }
      // ตัวลอยขึ้นหลังแรงกดเล็กน้อย เพราะมีมวล · สปริงทำให้ไม่กระตุกตามปีก
      state.power = lift(state.phase) * state.effort;
      state.heave = spring(bob, state.effort * .115 * Math.cos(TAU * (state.phase - DOWN - .06)) * (.75 + .5 * state.climb), dt, 5, .8);
      return state;
    },
  };
}

const pose = makePose();
const LEGS = poseOf({});
// ลำตัวตอนบิน: ขาหน่วงตามแรงยก อกยืดตอนกดปีก แขนว่างช่วยทรงตัว
export function flyPose(f, time, out = pose) {
  bodyPose(f, time, out);
  STANCE[f.kind]?.(f, time, out);
  return out;
}
const grace = makePose();
// นางฟ้า: ลอยนิ่งแล้วแขนผายออก ปลายเท้าชี้ · ช่วงห่อปีกไขว้แขนแนบอกก่อนผายออกพร้อมปีก
function angelPose(f, time, out) {
  grace.set(out);
  const breath = Math.sin(time * 1.2), throwOpen = f.burst2;
  grace[P.cpitch] = -.16 - .20 * throwOpen; grace[P.hpitch] = out[P.hpitch] - .08 - .14 * throwOpen;
  grace[P.lx] = .075; grace[P.ly] = .02; grace[P.lz] = -.04; grace[P.lpitch] = 1.20; grace[P.lyaw] = .05;
  grace[P.rx] = -.085; grace[P.ry] = .17 + .02 * breath; grace[P.rz] = -.10; grace[P.rpitch] = 1.35; grace[P.ryaw] = -.10;
  for (const [at, side] of [[P.Rx, -1], [P.Lx, 1]]) {
    swingArm(grace, at, side, .10 + .05 * breath + .12 * f.power, .42, 1.02 + .16 * f.power + .45 * throwOpen);
    if (f.wrap > 0) {
      const to = [side * -.06, 1.0 + side * .03, .33, side * -.75, .65, .1];
      for (let i = 0; i < 6; i++) grace[at + i] = mix(grace[at + i], to[i], f.wrap);
    }
  }
  grace[P.elbowR] = grace[P.elbowL] = 1.1;
  blend(out, grace, Math.max(1 - f.cruise, f.wrap));
}
// ปีกดำ: ลอยแบบนักล่า อกโน้มไปหน้า เข่าหนึ่งยกสูง มือกางต่ำข้างหลัง · ช่วงหุบย่อตัวเตรียมโจน
function ravenPose(f, time, out) {
  grace.set(out);
  const breath = Math.sin(time * 1.6), snap = f.burst2;
  grace[P.cpitch] = .20 - .42 * snap; grace[P.hpitch] = out[P.hpitch] + .02 - .16 * snap;
  grace[P.lx] = .15; grace[P.ly] = .34 - .12 * snap; grace[P.lz] = .22; grace[P.lpitch] = .55;
  grace[P.rx] = -.15; grace[P.ry] = .02 + .02 * breath; grace[P.rz] = -.24; grace[P.rpitch] = 1.35;
  for (const [at, side] of [[P.Rx, -1], [P.Lx, 1]]) swingArm(grace, at, side, -.42 - .10 * f.power, .50, .72 + .05 * breath + .50 * snap);
  if (f.coil > 0) {
    grace[P.py] -= .16 * f.coil; grace[P.cpitch] += .42 * f.coil;
    for (const [at, side] of [[P.Rx, -1], [P.Lx, 1]]) {
      const to = [side * .16, .92, .30, side * -.6, .5, .4];
      for (let i = 0; i < 6; i++) grace[at + i] = mix(grace[at + i], to[i], f.coil);
    }
  }
  grace[P.elbowR] = grace[P.elbowL] = 1.2;
  blend(out, grace, Math.max(1 - f.cruise, f.coil));
}
// หงส์: แขนพลิ้วเป็นคลื่นตามปีกเหมือนบัลเลต์ ขาชิดปลายเท้าทอดหลัง ตัวแอ่นรับแสงตอนคลี่ปีก
function auroraPose(f, time, out) {
  grace.set(out);
  const opening = Math.sin(Math.PI * clamp(f.bloom)); // 0 ตอนพัก สูงสุดกลางท่า
  grace[P.cpitch] = -.14 - .30 * opening; grace[P.hpitch] = out[P.hpitch] - .10 - .20 * opening;
  grace[P.croll] = .06 * Math.sin(time * .9); grace[P.hroll] = -.05 * Math.sin(time * .9);
  grace[P.lx] = .06; grace[P.ly] = .05; grace[P.lz] = -.16; grace[P.lpitch] = 1.45; grace[P.lyaw] = .04;
  grace[P.rx] = -.07; grace[P.ry] = .24 + .02 * Math.sin(time * 1.1); grace[P.rz] = -.02; grace[P.rpitch] = 1.40; grace[P.ryaw] = -.06;
  for (const [at, side] of [[P.Rx, -1], [P.Lx, 1]]) {
    const wave = Math.sin(time * 1.5 + (side > 0 ? 0 : .7));
    swingArm(grace, at, side, .16 + .10 * wave, .30, 1.32 + .22 * wave + .16 * f.power + .55 * opening);
  }
  grace[P.elbowR] = grace[P.elbowL] = 1.0;
  blend(out, grace, Math.max(1 - f.cruise, opening));
}
const STANCE = { seraph: angelPose, raven: ravenPose, aurora: auroraPose, phoenix: angelPose, lunaria: auroraPose };
function bodyPose(f, time, out) {
  out.set(LEGS);
  const { cruise, power, heave, glide, brake, climb } = f;
  const sway = Math.sin(time * 1.9);
  const lag = heave * 1.5;
  out[P.pz] = -.02;
  out[P.ppitch] = .06 - .10 * power;
  out[P.cpitch] = -.12 - .10 * power + .06 * cruise + .12 * brake;
  out[P.cyaw] = .03 * sway;
  out[P.croll] = f.roll * -.12;
  // ศีรษะมองทางที่ไปแม้ตัวราบ
  out[P.hpitch] = -.62 * f.pitch + .04 * brake;
  out[P.hyaw] = f.roll * -.25;
  const hang = 1 - cruise;
  // ลอยนิ่ง: เข่าหนึ่งยก อีกข้างทอด · พุ่ง: เหยียดตามลมเหลื่อมกัน
  out[P.lx] = .13; out[P.ly] = .20 * hang + .02 * cruise - lag * .6 + .14 * brake; out[P.lz] = .10 * hang - .12 * cruise + .26 * brake + .02 * sway;
  out[P.lpitch] = .75 * hang + 1.15 * cruise - .7 * brake;
  out[P.rx] = -.13; out[P.ry] = .03 * hang + .07 * cruise - lag + .12 * brake; out[P.rz] = -.10 * hang - .22 * cruise + .26 * brake - .02 * sway;
  out[P.rpitch] = 1.05 * hang + 1.3 * cruise - .9 * brake;
  out[P.lyaw] = .10; out[P.ryaw] = -.10; out[P.knee] = .12 * hang;
  for (const [at, side] of [[P.Rx, -1], [P.Lx, 1]]) {
    const back = mix(.10, -.55, cruise) * (1 - .6 * glide) + .22 * power + .35 * brake;
    swingArm(out, at, side, back, .35 + .15 * power, mix(.55, .42, cruise) + .38 * glide + .10 * climb + .06 * sway * side);
  }
  out[P.elbowR] = out[P.elbowL] = .8;
}

