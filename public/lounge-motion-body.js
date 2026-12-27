// รวมทุกท่าเป็นท่าเดียวต่อเฟรม: ยืน → ก้าว → ถือของ → ลอย → บิน → ว่าย → นั่ง → กัน → ตี → ท่ามือ
// แต่ละชั้นมีน้ำหนักของตัวเองและไหลเข้าออก จึงเปลี่ยนท่ากลางทางได้โดยไม่กระตุก
import { P, blend, blendRange, clamp, makePose, mix, smooth, spring, springState } from './lounge-motion-pose.js';
import { climbPose } from './lounge-motion-climb.js';
import { ANKLE_H, BALL, addLanding, addSneak, airPose, createGait, idlePose } from './lounge-motion-gait.js';
import { addRecoil, applyCarry, guardPose, hasGuard, isMelee, hasStrike, slidePose, spinTurn, strikePose, strikeWeight } from './lounge-strike.js';
import { EMOTES } from './lounge-motion-emote.js';
import { createFlight, flyPose } from './lounge-motion-flight.js';
import { createSwim, lyingPose, seatPose, SWIM_PIVOT } from './lounge-motion-rest.js';

const SCALE = .72, HIP = .72 * SCALE;
const approach = (cur, to, dt, rate) => {
  const next = cur + (to - cur) * (1 - Math.exp(-dt * rate));
  return Math.abs(next - to) < .002 ? to : next;
};
const setHand = (out, at, x, y, z, ax, ay, az) => {
  out[at] = x; out[at + 1] = y; out[at + 2] = z;
  if (ax !== undefined) { out[at + 3] = ax; out[at + 4] = ay; out[at + 5] = az; }
};
// ท่าตีทั่วไปของลานฟังเพลงและท่าปิดเกม แปลงเป็นท่าของอาวุธที่ถืออยู่
const BASIC = { sword: 'slash', hammer: 'slam', staff: 'cast', bow: 'shoot', dagger: 'jab' };
const FINISH = { sword: 'chop', hammer: 'slam', staff: 'cast', bow: 'shoot', dagger: 'dchop' };
export function strikeType(kind, type) {
  if (type === 'punch') return BASIC[kind] ?? null;
  if (type === 'finisher') return FINISH[kind] ?? null;
  return hasStrike(kind, type) ? type : null;
}

// ---------- ท่ามือที่ซ้อนบนท่าอื่น ----------
const fade = (gs, a = .16, b = .22) => smooth(Math.min(gs.t / a, (gs.dur - gs.t) / b));
const temp = makePose();
const HAND_POSES = {
  wave(p, t) {
    setHand(p, P.Rx, -.62 + .13 * Math.sin(t * 11), 1.50 + .03 * Math.cos(t * 22), .22, .55 * Math.cos(t * 11), .1, .9);
    p[P.croll] += .05; p[P.hroll] -= .06; p[P.elbowR] = 1.5;
  },
  clap(p, t) {
    const open = Math.abs(Math.sin(t * 10));
    setHand(p, P.Rx, -.03 - .17 * open, 1.02 + .03 * open, .50, -.1, .6, .8);
    setHand(p, P.Lx, .03 + .17 * open, 1.02 + .03 * open, .50, .1, .6, .8);
    p[P.cpitch] += .03 * (1 - open);
  },
  cry(p, t) {
    const sob = Math.sin(t * 13) * .5 + .5;
    setHand(p, P.Rx, -.15, 1.36, .50, .8, .5, .1); setHand(p, P.Lx, .15, 1.36, .50, -.8, .5, .1);
    p[P.hpitch] += .34 + .05 * sob; p[P.cpitch] += .22 + .04 * sob; p[P.py] -= .03 * sob;
  },
  angry(p, t) {
    const shake = Math.sin(t * 30) * .012;
    setHand(p, P.Rx, -.46 + shake, .70, .20, -.3, 0, 1); setHand(p, P.Lx, .46 + shake, .70, .20, .3, 0, 1);
    p[P.cpitch] += .13; p[P.hpitch] += .12; p[P.croll] += shake * 3; p[P.py] -= .03;
    // กระทืบเท้าทีละจังหวะ
    p[P.ry] += .11 * Math.max(0, Math.sin(t * 9)); p[P.rpitch] += .1 * Math.max(0, Math.sin(t * 9));
  },
};
function drink(p, gs) {
  const t = clamp(gs.t / gs.dur);
  const sip = smooth((t - .12) / .14) * (1 - smooth((t - .78) / .12));
  const gulp = Math.max(0, Math.sin(TAU3 * clamp((t - .3) / .45))) * sip;
  setHand(p, P.Lx, .20 - .10 * sip, 1.0 + .40 * sip + .03 * gulp, .46, -.2, .3, 1);
  p[P.hpitch] += -.42 * sip + .06 * gulp;
  p[P.cpitch] += -.13 * sip + .10 * Math.sin(Math.PI * clamp((t - .8) / .2));
  p[P.elbowL] = 1.2;
}
const TAU3 = Math.PI * 6;

export function createBody(seed = Math.random()) {
  const pose = makePose();
  const gait = createGait(), flight = createFlight(), swim = createSwim();
  const w = { going: 0, run: 0, air: 0, guard: 0, swim: 0, hello: 0, still: 0, drag: 0, item: 0, sneak: 0, climb: 0 };
  const crouch = springState(), recoil = springState();
  const spin = { yaw: 0 };
  const move = { y: 0, pitch: 0, roll: 0, yaw: 0, pivot: HIP, z: 0 };
  let guardKind = 'sword', seatKind = 'chair', seatHeight, clock = seed * 20, up = 0;

  function ground(dt, s) {
    const turning = s.speed < .1 ? Math.min(.35, Math.abs(s.lean) * 1.6) : 0;
    const speed = Math.max(s.speed, turning);
    w.going = approach(w.going, smooth(speed / .32), dt, 13);
    w.run = approach(w.run, smooth((speed - 1.05) / .5), dt, 9);
    // ออกตัวโน้มไปข้างหน้า เบรกเอนหลัง ตามผลต่างความเร็วกับมวลตัว
    w.drag = approach(w.drag, speed, dt, 5);
    pose.set(idlePose(clock, seed, Math.max(w.guard, s.kind === 'dagger' ? .5 : 0)));
    if (w.going > 0) blend(pose, gait.step(dt, speed, turning ? { x: 0, z: .2 } : s.local), w.going);
    const push = clamp(speed - w.drag, -1, 1);
    pose[P.ppitch] += .20 * push; pose[P.hpitch] -= .10 * push;
    if (isMelee(s.kind)) applyCarry(pose, s.kind, { phase: gait.phase(), moving: w.going, run: w.run });
    else if (s.item) holdItem(s.item);
  }
  // ของเล่นในลาน: ถือหน้าอกข้างตัว ขยับตามก้าวเล็กน้อย
  function holdItem({ aim, both }) {
    const sway = w.going * Math.cos(gait.phase() * Math.PI * 2);
    setHand(pose, P.Rx, -.40, .84 + .015 * Math.abs(sway), .34 + .05 * sway, ...aim);
    pose[P.Rex] = 1; pose[P.Rey] = 0; pose[P.Rez] = 0;
    if (both) {
      setHand(pose, P.Lx, .40, .84, .34 - .05 * sway, -aim[0], aim[1], aim[2]);
      pose[P.Lex] = 1; pose[P.Ley] = 0; pose[P.Lez] = 0;
    }
  }
  // กระโปรงยาว: ยกเท้าและตวัดส้นเตี้ยลง น่องจึงไม่ดันทะลุผ้า ปลายเท้ายังแตะพื้นที่เดิม
  function longHem() {
    const tip = (a) => Math.max(0, BALL * Math.sin(a) + ANKLE_H * (Math.cos(a) - 1));
    for (const [y, pitch] of [[P.ly, P.lpitch], [P.ry, P.rpitch]]) {
      const old = Math.max(0, pose[pitch]), low = old * .72;
      const lift = Math.max(0, pose[y] - tip(old));
      if (pose[pitch] > 0) pose[pitch] = low;
      pose[y] = Math.min(pose[y], tip(low) + lift * .40);
    }
  }
  function inAir(dt, s) {
    w.air = approach(w.air, s.air === null || s.flying ? 0 : 1, dt, s.air === null ? 16 : 13);
    if (s.air !== null) up = approach(up, s.air, dt, 18);
    if (!w.air) return;
    temp.set(airPose(up, Math.min(1, s.speed), clock));
    if (s.kind || s.item) { // อาวุธตามแรงเฉื่อย: ขึ้นถ่วงต่ำ ลงลอยสูง
      for (let i = P.Rx; i <= P.slide; i++) temp[i] = pose[i];
      temp[P.Ry] -= .20 * up - .08; temp[P.Rx] -= .08 + .06 * Math.max(0, -up); temp[P.Rz] += .10 * up; temp[P.Ray] += .34 * up;
      if (s.kind === 'dagger') { temp[P.Ly] -= .10 * up - .04; temp[P.Lx] += .10; }
      else if (!pose[P.twin]) { const free = airPose(up, 1, clock); for (let i = P.Lx; i <= P.Lez; i++) temp[i] = free[i]; }
    }
    blend(pose, temp, w.air);
  }
  function fly(dt, s) {
    const f = flight.step(dt, s);
    if (f.on < .003) return;
    const p = flyPose(f, clock);
    blendRange(pose, p, f.on, 'px', 'ryaw');
    const free = s.kind || s.item ? 'Lx' : 'Rx';
    if (s.kind === 'dagger' || pose[P.twin] > .5) return;
    blendRange(pose, p, f.on, free, 'Lez');
  }
  function water(dt, s) {
    w.swim = approach(w.swim, s.swim ? 1 : 0, dt, 7);
    if (!w.swim) return null;
    const out = swim.step(dt, { mode: s.swim ?? 'surface', speed: s.speed, air: s.air, lean: s.lean });
    blend(pose, out.pose, w.swim);
    return out;
  }
  function resting(s) {
    if (s.sitK > 0) {
      if (s.seated) { seatKind = s.rest === 'sit' ? 'floor' : s.seat ?? 'chair'; seatHeight = s.seatHeight; }
      const p = seatPose(seatKind, clock, { height: seatHeight, seed, fullSkirt: s.fullSkirt });
      if (s.item) {
        // มือยังถือของ แต่เข่าต้องหันตามเท้าเหมือนตอนมือว่าง
        blendRange(pose, p, s.sitK, 'px', 'ryaw');
        blendRange(pose, p, s.sitK, 'kneeUp', 'knee');
      } else blend(pose, p, s.sitK);
      // กลางทางนั่ง: ก้มอกถ่ายน้ำหนักเหมือนลุก/นั่งจริง
      const through = Math.sin(Math.PI * s.sitK);
      pose[P.cpitch] += .32 * through; pose[P.ppitch] += .16 * through;
    }
    if (s.lieK > 0) blend(pose, lyingPose(clock), s.lieK);
  }
  function defend(dt, s) {
    const can = hasGuard(s.kind) && !s.sitK;
    if (can) guardKind = s.kind; // เก็บอาวุธระหว่างการ์ดกำลังลง ยังต้องรู้ว่าลงจากท่าไหน
    w.guard = approach(w.guard, s.guard && can ? 1 : 0, dt, s.guard ? 20 : 11);
    if (!w.guard) return;
    const k = smooth(w.guard), p = guardPose(guardKind, clock, temp);
    blendRange(pose, p, k * (1 - w.going) * (1 - w.air), 'px', 'ryaw');
    blendRange(pose, p, k, 'cyaw', 'hroll');
    blendRange(pose, p, k, 'Rx', 'knee');
    if (w.going) pose[P.py] -= .05 * k * w.going;
    // ค้อนพักบนบ่าหันไปข้างหลัง แต่การ์ดหันไปอีกฝั่ง ผสมตรงๆ หัวค้อนจะลากผ่านหน้า จึงให้อ้อมออกข้างหน้า
    if (guardKind === 'hammer') {
      const arc = Math.sin(Math.PI * k);
      pose[P.Raz] += 1.5 * arc; pose[P.Rz] += .20 * arc; pose[P.Ry] -= .06 * arc;
    }
  }
  function attack(s) {
    const gs = s.gesture;
    const type = gs && strikeType(s.kind, gs.type);
    if (!type) return;
    const cue = { type, t: gs.t, dur: gs.dur, hit: gs.hit };
    const p = strikePose(s.kind, cue, temp), k = strikeWeight(cue);
    const legs = k * (1 - .9 * w.going) * (1 - .8 * w.air) * (1 - s.sitK);
    blendRange(pose, p, legs, 'px', 'pz');
    blendRange(pose, p, k * (1 - .5 * w.going), 'pyaw', 'proll');
    blendRange(pose, p, legs, 'lx', 'ryaw');
    blendRange(pose, p, k, 'cyaw', 'hroll');
    blendRange(pose, p, k, 'Rx', 'knee');
    if (type === 'spinslam' || (gs.type === 'finisher' && s.kind !== 'bow')) spin.yaw = spinTurn(cue);
    if (gs.type === 'finisher') { // กระโดดหมุนก่อนลงมือ แล้วลงพร้อมจังหวะโดน
      const at = clamp(gs.t / (gs.dur * (gs.hit ?? .62)));
      move.y += .55 * Math.sin(Math.PI * smooth((at - .25) / .75));
    }
  }
  function react(s) {
    const gs = s.gesture;
    if (gs?.type === 'flinch') addRecoil(pose, Math.sin(Math.PI * Math.pow(clamp(gs.t / gs.dur), .45)) * 1.1);
    addRecoil(pose, recoil.x);
    if (gs?.type === 'dash') {
      const k = fade(gs, .07, .10);
      temp.set(pose);
      temp[P.py] -= .15; temp[P.ppitch] += .30; temp[P.cpitch] += .22; temp[P.hpitch] -= .10;
      temp[P.lz] = .38; temp[P.ly] = .06; temp[P.lpitch] = -.2; temp[P.rz] = -.52; temp[P.ry] = .10; temp[P.rpitch] = 1.1;
      temp[P.Rz] -= .28; temp[P.Lz] -= .30; temp[P.Ry] += .06;
      blend(pose, temp, k);
    }
  }
  function handsOver(s) {
    const gs = s.gesture;
    const emote = gs && !strikeType(s.kind, gs.type) && EMOTES[gs.type];
    if (emote) emote({ pose, temp, gs, move, spin, clock, still: (1 - w.going) * (1 - s.sitK) * (1 - w.air) });
    if (gs?.type === 'ko' && s.kind) { // แขนกางออก อาวุธราบไปกับพื้นข้างตัว ไม่ทับหน้า
      const k = smooth(gs.t / .3);
      const drop = (at, side) => [.74 * side, pose[at + 1] + .10, pose[at + 2] + .22, .96 * side, .04, .26].forEach((v, i) => { pose[at + i] += (v - pose[at + i]) * k; });
      drop(P.Rx, -1);
      if (s.kind === 'dagger') drop(P.Lx, 1);
      pose[P.twin] *= 1 - k;
    }
    if (gs && HAND_POSES[gs.type]) {
      temp.set(pose); HAND_POSES[gs.type](temp, gs.t);
      temp[P.twin] = 0;
      blend(pose, temp, fade(gs));
    }
    if (gs?.type === 'drink') { temp.set(pose); drink(temp, gs); temp[P.twin] = 0; blend(pose, temp, fade(gs, .18, .24)); }
    if (w.hello > 0) { temp.set(pose); HAND_POSES.wave(temp, clock * .8); blend(pose, temp, smooth(w.hello)); }
    if (s.fishing) { // มือขวาถือคันเบ็ด อีกมือประคองด้าม
      setHand(pose, P.Rx, -.26, .84, .46, .05, .6, .8); pose[P.Rex] = 1; pose[P.Rey] = 0; pose[P.Rez] = 0;
      setHand(pose, P.Lx, .02, .74, .40, .05, .6, .8);
      pose[P.cyaw] -= .08; pose[P.cpitch] += .05;
    }
    if (s.groove !== null && !gs && !s.sitK) {
      const beat = Math.abs(Math.sin(s.groove * Math.PI)), side = Math.sin(s.groove * Math.PI);
      setHand(pose, P.Lx, .44, 1.06 + beat * .22, .36, 0, .8, .5);
      if (!s.kind) setHand(pose, P.Rx, -.44, 1.06 + beat * .22, .36, 0, .8, .5);
      pose[P.py] -= .05 * (1 - beat); pose[P.croll] += .10 * side; pose[P.px] += .03 * side; pose[P.pyaw] += .14 * side;
    }
  }
  // กระโดดในหน้าพรีวิวที่รากไม่ขยับ: จำลองย่อ → พุ่ง → ลอย → ลง
  function previewJump(s) {
    const gs = s.gesture;
    if (gs?.type !== 'jump' || s.air !== null || gs.real) { if (gs?.type === 'jump' && s.air !== null) gs.real = true; return s; }
    const t = clamp(gs.t / gs.dur);
    if (t < .16) { addLater = .85 * smooth(t / .16); return s; }
    const a = clamp((t - .16) / .62);
    if (a >= 1) { if (!gs.landed) { gs.landed = true; crouch.v = 9; } return s; }
    move.y += .62 * 4 * a * (1 - a);
    return { ...s, air: 1 - 2 * a };
  }
  let addLater = 0, lastLadder = null;

  return {
    pose, flight, weights: w, move,
    seatKind: () => seatKind,
    land(strength) { crouch.v = Math.max(crouch.v, 5 + 7 * strength); },
    bump(strength = 1) { recoil.v = 9 * strength; },
    step(dt, input) {
      clock += dt;
      Object.assign(move, { y: 0, pitch: 0, roll: 0, yaw: 0, z: 0, pivot: HIP });
      addLater = 0; spin.yaw = 0;
      const s = previewJump(input);
      s.flying = s.fly || s.glide;
      w.hello = approach(w.hello, s.rest === 'hello' ? 1 : 0, dt, 8);
      w.sneak = approach(w.sneak, s.rest === 'sneak' ? 1 : 0, dt, 9);
      ground(dt, s);
      addSneak(pose, smooth(w.sneak), gait.phase(), w.going, clock, Boolean(s.kind || s.item));
      inAir(dt, s);
      if (s.longHem && !s.sitK) longHem();
      w.climb = approach(w.climb, s.ladder ? 1 : 0, dt, 12);
      if (s.ladder) lastLadder = s.ladder;
      if (w.climb) blend(pose, climbPose(lastLadder), smooth(w.climb));
      addLanding(pose, clamp(Math.max(addLater, spring(crouch, 0, dt, 2.3, .82)), 0, 1.1) * (1 - s.sitK));
      fly(dt, s);
      const pool = water(dt, s);
      resting(s);
      defend(dt, s);
      attack(s);
      spring(recoil, 0, dt, 3, .7);
      react(s);
      if (s.gesture?.type === 'roll') slidePose(clamp(s.gesture.t / s.gesture.dur), pose);
      handsOver(s);
      const f = flight.state;
      move.y += f.heave * f.on;
      move.pitch = f.pitch * (1 - w.swim);
      move.roll = (f.roll + f.barrel) * (1 - w.swim) - s.lean * .16 * w.going * (1 - f.on) * (1 - s.sitK) * Math.min(1, s.speed);
      move.yaw = spin.yaw + f.spin;
      if (pool) {
        move.pitch += pool.pitch * w.swim; move.roll += pool.roll * w.swim;
        move.pivot = mix(move.pivot, SWIM_PIVOT, w.swim);
        // รากของคนลอยน้ำอยู่ใต้ผิวน้ำครึ่งเมตร กดตัวลงให้น้ำอยู่ระดับอก
        move.y += (pool.bob - (s.swim === 'dive' ? .1 : .20)) * w.swim;
      }
      return pose;
    },
    gripSlide: (p) => p[P.slide],
    // จุดจับไพ่มาจากโต๊ะ (พิกัดโมเดล ซึ่งพื้นท่าอยู่ต่ำกว่าจุดตั้งต้น)
    holdCards(left, right, hold) {
      temp.set(pose);
      setHand(temp, P.Lx, left.x, left.y, left.z, -.5, .6, .6);
      setHand(temp, P.Rx, right.x, right.y, right.z, .5, .6, .6);
      temp[P.hpitch] += .24; temp[P.cpitch] += .08;
      blend(pose, temp, hold);
    },
  };
}
