// ท่าทั้งตัวเก็บเป็นตัวเลขชุดเดียว ทุกท่า (เดิน ตี กัน บิน นั่ง ว่าย) จึงผสมเข้าหากันได้โดยไม่กระตุก
// หน่วยเป็นของโมเดลก่อนย่อ แกน +x = ซ้ายของตัว, +y = ขึ้น, +z = หน้า · y ของเท้าวัดจากพื้น
import * as T from 'three';

const FIELDS = [
  'px', 'py', 'pz', 'pyaw', 'ppitch', 'proll', // เชิงกราน
  'cyaw', 'cpitch', 'croll', // อกเทียบเชิงกราน
  'hyaw', 'hpitch', 'hroll', // หัวเทียบโลก สายตาจึงนิ่งแม้อกบิด
  'lx', 'ly', 'lz', 'lpitch', 'lyaw', // เท้าซ้าย
  'rx', 'ry', 'rz', 'rpitch', 'ryaw', // เท้าขวา
  'Rx', 'Ry', 'Rz', 'Rax', 'Ray', 'Raz', 'Rex', 'Rey', 'Rez', // มือขวา จุดจับ + แกนด้าม + แนวคม
  'Lx', 'Ly', 'Lz', 'Lax', 'Lay', 'Laz', 'Lex', 'Ley', 'Lez',
  'twin', 'twinAt', // มือซ้ายจับด้ามเดียวกับมือขวา ห่างกันเท่า twinAt ตามแนวด้าม
  'slide', // เลื่อนด้ามผ่านกำมือ เช่นจับคทาสูงขึ้นตอนยันพื้น
  'elbowR', 'elbowL', // ศอกกางออกข้างแค่ไหน
  'knee', // เข่าแบะออกข้าง
];
export const P = Object.fromEntries(FIELDS.map((name, i) => [name, i]));
export const POSE_SIZE = FIELDS.length;
export const THIGH = 1.62; // ต้องตรงกับที่ lounge-human.js ยืดกระดูก
export const SHIN = 1.78;
// ขายาวกว่ารุ่นก่อนเท่านี้ ท่านั่งและนอนใช้ลดตัวลงให้ก้นแตะเบาะเท่าเดิม
export const TALLER = .2271 * (THIGH - 1.49) + .1494 * (SHIN - 1.62);
export const FLOOR = -.2035 - TALLER; // ขายาวขึ้นแล้วพื้นจึงอยู่ต่ำกว่าจุดตั้งต้นของโมเดล
export const ANKLE = .145;

export const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => { const v = clamp(t); return v * v * (3 - 2 * v); };
export const smoother = (t) => { const v = clamp(t); return v * v * v * (v * (v * 6 - 15) + 10); };
export const makePose = () => new Float32Array(POSE_SIZE);

const STAND = {
  lx: .165, ly: 0, lz: .03, lyaw: .14, rx: -.165, ry: 0, rz: -.03, ryaw: -.14,
  Rx: -.47, Ry: .62, Rz: .1, Rax: -.1, Ray: -.1, Raz: 1, Rex: 0, Rey: -1, Rez: 0,
  Lx: .47, Ly: .62, Lz: .1, Lax: .1, Lay: -.1, Laz: 1, Lex: 0, Ley: -1, Lez: 0,
  elbowR: .35, elbowL: .35,
};
export function poseOf(values, base = STAND) {
  const out = makePose();
  for (const [name, value] of Object.entries({ ...base, ...values })) {
    if (!(name in P)) throw Error('ไม่รู้จักช่องท่า ' + name);
    out[P[name]] = value;
  }
  return out;
}
export const standPose = () => poseOf({});

export function blend(out, target, k) {
  if (k >= 1) out.set(target);
  else if (k > 0) for (let i = 0; i < POSE_SIZE; i++) out[i] += (target[i] - out[i]) * k;
  return out;
}
export function blendRange(out, target, k, from, to) {
  if (k > 0) for (let i = P[from]; i <= P[to]; i++) out[i] += (target[i] - out[i]) * Math.min(1, k);
  return out;
}

// เส้นโค้ง Hermite ผ่านทุกคีย์โดยไม่หยุดกลางทาง ต่างจาก ease ทีละช่วงที่ทำให้อาวุธชะงักเป็นจังหวะ
export function makeTrack(keys) {
  const slopes = keys.map((key, i) => {
    const out = makePose();
    const a = keys[i - 1], b = keys[i + 1];
    if (!a || !b || key.hold) return out;
    for (let c = 0; c < POSE_SIZE; c++) {
      const before = (key.v[c] - a.v[c]) / (key.t - a.t);
      const after = (b.v[c] - key.v[c]) / (b.t - key.t);
      // จุดกลับทิศให้ความเร็วเป็นศูนย์ จะได้ไม่เลยออกนอกท่าที่วางไว้
      if (before * after > 0) out[c] = 2 * before * after / (before + after);
    }
    return out;
  });
  return { keys, slopes };
}
export function sampleTrack({ keys, slopes }, t, out) {
  let i = 0;
  while (i < keys.length - 2 && t > keys[i + 1].t) i++;
  const a = keys[i], b = keys[i + 1], span = b.t - a.t;
  const u = clamp((t - a.t) / span), u2 = u * u, u3 = u2 * u;
  const h1 = 2 * u3 - 3 * u2 + 1, h2 = (u3 - 2 * u2 + u) * span, h3 = 3 * u2 - 2 * u3, h4 = (u3 - u2) * span;
  for (let c = 0; c < POSE_SIZE; c++) out[c] = h1 * a.v[c] + h2 * slopes[i][c] + h3 * b.v[c] + h4 * slopes[i + 1][c];
  return out;
}

// สปริงแบบแบ่งก้าวย่อย ไม่ระเบิดเมื่อเฟรมตก ใช้กับแรงเฉื่อยของอาวุธ ตัว และปลายปีก
export function spring(state, target, dt, frequency, damping = 1) {
  const w = frequency * Math.PI * 2;
  const steps = Math.max(1, Math.ceil(dt * w / .35));
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    state.v += (w * w * (target - state.x) - 2 * damping * w * state.v) * h;
    state.x += state.v * h;
  }
  return state.x;
}
export const springState = (x = 0) => ({ x, v: 0 });

// ---------- วางท่าลงกระดูก ----------
const V = T.Vector3, Q = T.Quaternion;
const REST = {
  hips: [0, .406, 0], spine: [0, .192, 0], chest: [0, .375, 0], head: [0, .268, 0],
  shoulder: [.212, .134, 0], hip: [.171, .113, 0],
};
const UPPER = .2425 * 1.18, FORE = .2595 * 1.19, THIGH_LEN = .2271 * THIGH, SHIN_LEN = .1494 * SHIN;
export const ARM_REACH = UPPER + FORE;
export const LEG_REACH = THIGH_LEN + SHIN_LEN;
const GRIP = [.17, -.058]; // จากข้อมือถึงกลางกำมือ ตามแนวนิ้วและด้านฝ่ามือ
const euler = new T.Euler(0, 0, 0, 'YXZ');
const turn = (out, pitch, yaw, roll) => out.setFromEuler(euler.set(pitch, yaw, roll, 'YXZ'));

const s = {
  hipsQ: new Q(), spineLocal: new Q(), chestLocal: new Q(), spineQ: new Q(), chestQ: new Q(), headQ: new Q(),
  hipsP: new V(), chestP: new V(), root: new V(), end: new V(), mid: new V(), dir: new V(), pole: new V(), bend: new V(),
  from: new V(), fit: new Q(), aim: new V(), edge: new V(), face: new V(), knuckle: new V(), offset: new V(),
  basis: new T.Matrix4(), hand: new Q(), upper: new Q(), lower: new Q(), foot: new Q(), other: new V(),
};
function normalize(v, x, y, z) {
  if (v.lengthSq() < 1e-6) v.set(x, y, z);
  return v.normalize();
}
// คืนตำแหน่งข้อกลาง (ศอก/เข่า) และดึงปลายให้อยู่ในระยะที่แขนขาเอื้อมถึง
export function solveLimb(root, end, pole, a, b, mid) {
  s.dir.subVectors(end, root);
  const raw = s.dir.length();
  const reach = clamp(raw, Math.abs(a - b) + 1e-3, (a + b) * .998);
  normalize(s.dir, 0, -1, 0);
  end.copy(root).addScaledVector(s.dir, reach);
  s.bend.copy(pole).addScaledVector(s.dir, -pole.dot(s.dir));
  normalize(s.bend, 0, 0, 1);
  const along = (a * a + reach * reach - b * b) / (2 * reach);
  mid.copy(root).addScaledVector(s.dir, along).addScaledVector(s.bend, Math.sqrt(Math.max(0, a * a - along * along)));
  return raw - reach;
}

function readRest(model) {
  model.updateWorldMatrix(true, true);
  const inv = new Q(), bones = {};
  model.getWorldQuaternion(inv).invert();
  const names = ['hips', 'spine', 'chest', 'head'];
  for (const side of ['l', 'r']) names.push(...['upperarm', 'lowerarm', 'wrist', 'upperleg', 'lowerleg', 'foot'].map((n) => n + side));
  for (const name of names) {
    const bone = model.getObjectByName(name);
    if (!bone) return null;
    bones[name] = { bone, local: bone.quaternion.clone(), world: bone.getWorldQuaternion(new Q()).premultiply(inv), clip: new Q(), next: new Q() };
  }
  return bones;
}

export function createPoser(model) {
  const bones = readRest(model);
  if (!bones) return null;
  const list = Object.values(bones);
  const upperNames = new Set(['spine', 'chest', 'head', 'upperarml', 'lowerarml', 'wristl', 'upperarmr', 'lowerarmr', 'wristr']);
  const hipsRest = new V(...REST.hips), hipsClip = new V(), hipsNext = new V();
  const grips = { r: { aim: new V(), edge: new V(), turn: new Q() }, l: { aim: new V(), edge: new V(), turn: new Q() } };
  const socket = new Q().setFromRotationMatrix(new T.Matrix4().makeBasis(new V(-1, 0, 0), new V(0, 0, 1), new V(0, 1, 0)));

  function solveArm(p, side) {
    const left = side === 'l', sign = left ? 1 : -1;
    const at = P[left ? 'Lx' : 'Rx'];
    const grip = grips[side];
    grip.aim.set(p[at + 3], p[at + 4], p[at + 5]);
    normalize(grip.aim, 0, 0, 1);
    grip.edge.set(p[at + 6], p[at + 7], p[at + 8]);
    grip.edge.addScaledVector(grip.aim, -grip.edge.dot(grip.aim));
    if (grip.edge.lengthSq() < 1e-5) grip.edge.set(grip.aim.y, -grip.aim.x, .001);
    grip.edge.normalize();
    s.root.set(sign * REST.shoulder[0], REST.shoulder[1], 0).applyQuaternion(s.chestQ).add(s.chestP);
    s.end.set(p[at], p[at + 1], p[at + 2]);
    s.aim.copy(grip.aim);
    if (left && p[P.twin] > .001) {
      s.other.set(p[P.Rx], p[P.Ry], p[P.Rz]).addScaledVector(grips.r.aim, p[P.twinAt]);
      s.end.lerp(s.other, p[P.twin]);
      s.aim.lerp(grips.r.aim, p[P.twin]);
      normalize(s.aim, 0, 0, 1);
    }
    // กำมือหมุนรอบด้ามได้อิสระ เลือกมุมที่ข้อมือหักน้อยสุดเมื่อเทียบแนวหัวไหล่ถึงด้าม
    s.knuckle.subVectors(s.end, s.root);
    s.knuckle.x += sign * .10;
    s.knuckle.y += .06;
    s.knuckle.addScaledVector(s.aim, -s.aim.dot(s.knuckle));
    normalize(s.knuckle, 0, -s.aim.z, s.aim.y);
    // ท่าตั้งต้นกางแขน: นิ้วชี้ออกข้าง ด้ามชี้หน้า
    s.offset.crossVectors(s.aim, s.knuckle).multiplyScalar(sign);
    s.from.copy(s.knuckle).multiplyScalar(sign);
    s.basis.makeBasis(s.from, s.offset, s.aim);
    s.hand.setFromRotationMatrix(s.basis);
    // มุมของอาวุธในกำมือ คิดจากท่าเป้าหมาย จึงกำแน่นแม้กำลังผสมกับคลิป
    s.offset.crossVectors(s.aim, s.knuckle).multiplyScalar(sign);
    s.face.copy(grip.edge).addScaledVector(s.aim, -s.aim.dot(grip.edge)).normalize();
    s.dir.crossVectors(s.face, s.aim);
    s.fit.setFromRotationMatrix(s.basis.makeBasis(s.face, s.aim, s.dir));
    grip.turn.copy(s.hand).multiply(socket).invert().multiply(s.fit);
    s.end.addScaledVector(s.knuckle, -GRIP[0]).addScaledVector(s.offset, -GRIP[1]);
    s.pole.set(sign * p[P[left ? 'elbowL' : 'elbowR']], -.75, -.75);
    solveLimb(s.root, s.end, s.pole, UPPER, FORE, s.mid);
    const up = bones['upperarm' + side], low = bones['lowerarm' + side], wrist = bones['wrist' + side];
    s.dir.subVectors(s.mid, s.root).normalize();
    s.from.set(sign, 0, 0).applyQuaternion(s.chestQ);
    s.upper.setFromUnitVectors(s.from, s.dir).multiply(s.chestQ);
    s.from.set(sign, 0, 0).applyQuaternion(s.upper);
    s.dir.subVectors(s.end, s.mid).normalize();
    s.lower.setFromUnitVectors(s.from, s.dir).multiply(s.upper);
    // เฉลี่ยการบิดข้อมือไปที่ปลายแขนด้วย ไม่งั้นปลอกแขนขาดจากมือ
    s.from.set(sign, 0, 0).applyQuaternion(s.hand);
    s.fit.setFromUnitVectors(s.from, s.dir).multiply(s.hand);
    s.lower.slerp(s.fit, .5);
    s.upper.multiply(up.world);
    s.lower.multiply(low.world);
    s.hand.multiply(wrist.world);
    up.next.copy(s.chestQ).multiply(bones.chest.world).invert().multiply(s.upper);
    low.next.copy(s.upper).invert().multiply(s.lower);
    wrist.next.copy(s.lower).invert().multiply(s.hand);
  }

  function solveLeg(p, side) {
    const left = side === 'l', sign = left ? 1 : -1;
    const at = P[left ? 'lx' : 'rx'];
    s.root.set(sign * REST.hip[0], REST.hip[1], 0).applyQuaternion(s.hipsQ).add(s.hipsP);
    s.end.set(p[at], p[at + 1] + ANKLE + FLOOR, p[at + 2] - .019);
    const yaw = p[at + 4];
    s.pole.set(Math.sin(p[P.pyaw] * .5 + yaw * .7) + sign * p[P.knee], .05, Math.cos(p[P.pyaw] * .5 + yaw * .7));
    solveLimb(s.root, s.end, s.pole, THIGH_LEN, SHIN_LEN, s.mid);
    const up = bones['upperleg' + side], low = bones['lowerleg' + side], foot = bones['foot' + side];
    // หมุนต้นขาตามทิศเข่าด้วย ชายเกราะจึงหันตามขาแทนที่จะค้างหน้าเดิม
    s.dir.subVectors(s.mid, s.root).normalize();
    limbFrame(s.upper, s.dir, s.pole);
    s.dir.subVectors(s.end, s.mid).normalize();
    limbFrame(s.lower, s.dir, s.pole);
    turn(s.foot, p[at + 3], yaw, 0);
    s.upper.multiply(up.world);
    s.lower.multiply(low.world);
    s.foot.multiply(foot.world);
    up.next.copy(s.hipsQ).multiply(bones.hips.world).invert().multiply(s.upper);
    low.next.copy(s.upper).invert().multiply(s.lower);
    foot.next.copy(s.lower).invert().multiply(s.foot);
  }
  // กรอบที่แกน -y ชี้ตามท่อนขา และแกน +z ใกล้ทิศเข่าที่สุด
  function limbFrame(out, down, forward) {
    s.face.copy(down).negate();
    s.from.crossVectors(s.face, forward);
    normalize(s.from, 1, 0, 0);
    s.edge.crossVectors(s.from, s.face);
    out.setFromRotationMatrix(s.basis.makeBasis(s.from, s.face, s.edge));
  }

  return {
    grips,
    bones,
    // จำท่าที่คลิปเขียนไว้ ก่อนผสมทับ
    capture() {
      for (const b of list) b.clip.copy(b.bone.quaternion);
      hipsClip.copy(bones.hips.bone.position);
    },
    restore() {
      for (const b of list) b.bone.quaternion.copy(b.clip);
      bones.hips.bone.position.copy(hipsClip);
    },
    apply(p, upperK = 1, lowerK = 1) {
      turn(s.hipsQ, p[P.ppitch], p[P.pyaw], p[P.proll]);
      s.hipsP.copy(hipsRest);
      s.hipsP.x += p[P.px]; s.hipsP.y += p[P.py]; s.hipsP.z += p[P.pz];
      hipsNext.copy(s.hipsP);
      turn(s.spineLocal, p[P.cpitch] * .45, p[P.cyaw] * .4, p[P.croll] * .45);
      turn(s.chestLocal, p[P.cpitch] * .55, p[P.cyaw] * .6, p[P.croll] * .55);
      s.spineQ.copy(s.hipsQ).multiply(s.spineLocal);
      s.chestQ.copy(s.spineQ).multiply(s.chestLocal);
      s.chestP.set(...REST.chest).applyQuaternion(s.spineQ);
      s.other.set(...REST.spine).applyQuaternion(s.hipsQ);
      s.chestP.add(s.other).add(s.hipsP);
      turn(s.headQ, p[P.hpitch], p[P.hyaw], p[P.hroll]);
      bones.hips.next.copy(s.hipsQ).multiply(bones.hips.world);
      bones.spine.next.copy(s.spineLocal);
      bones.chest.next.copy(s.chestLocal);
      bones.head.next.copy(s.chestQ).invert().multiply(s.headQ);
      solveArm(p, 'r');
      solveArm(p, 'l');
      solveLeg(p, 'l');
      solveLeg(p, 'r');
      for (const [name, b] of Object.entries(bones)) {
        const k = upperNames.has(name) ? upperK : lowerK;
        if (k >= 1) b.bone.quaternion.copy(b.next);
        else if (k > 0) b.bone.quaternion.copy(b.clip).slerp(b.next, k);
      }
      bones.hips.bone.position.copy(hipsClip).lerp(hipsNext, lowerK);
    },
  };
}
