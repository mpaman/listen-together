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
  'kneeUp', // แนวเข่าตอนเหยียดขาบนเบาะ ถ้าแกนชี้ไปทางเดียวกับข้อเท้า เข่าจะพลิก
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
const REACH_FAR = ARM_REACH * .92, REACH_EASE = ARM_REACH * .06, REACH_NEAR = .33;
const ARM_ROOM = .50; // ระยะที่น้อยที่สุดจากไหล่ถึงด้ามที่ศอกยังพับสวย
const TWIN_REACH = ARM_REACH * .9 + .15; // ข้อมืออยู่หลังด้ามราวหนึ่งกำมือ
const WRIST_EASE = .45, WRIST_MAX = .80; // เรเดียน ข้อมือเริ่มฝืนที่ 26 องศา และไม่เกิน 46
const HANDLE_TILT = .6; // ส่วนของมุมที่ด้ามเอียงในกำมือแทนการหักข้อมือ
const GRIP = [.17, -.058]; // จากข้อมือถึงกลางกำมือ ตามแนวนิ้วและด้านฝ่ามือ
const euler = new T.Euler(0, 0, 0, 'YXZ');
const turn = (out, pitch, yaw, roll) => out.setFromEuler(euler.set(pitch, yaw, roll, 'YXZ'));

const s = {
  hipsQ: new Q(), spineLocal: new Q(), chestLocal: new Q(), spineQ: new Q(), chestQ: new Q(), headQ: new Q(),
  hipsP: new V(), chestP: new V(), root: new V(), end: new V(), mid: new V(), dir: new V(), pole: new V(), bend: new V(),
  from: new V(), fit: new Q(), aim: new V(), edge: new V(), face: new V(), knuckle: new V(), offset: new V(), fore: new V(), palm: new V(),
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

const makeGrip = () => ({ aim: new V(), edge: new V(), at: new V(), turn: new Q() });
// ระยะไหล่ถึงข้อมือ: ใกล้สุดขอบแล้วค่อยๆ ชะลอ แขนจึงไม่ดีดตึงเป็นไม้และไม่พับจนต้นแขนทับปลายแขน
function easeReach(root, end) {
  s.dir.subVectors(end, root);
  const raw = s.dir.length();
  let reach = raw;
  if (raw > REACH_FAR) reach = REACH_FAR + REACH_EASE * (1 - Math.exp((REACH_FAR - raw) / REACH_EASE));
  else if (raw < REACH_NEAR) reach = REACH_NEAR - .07 * (1 - Math.exp((raw - REACH_NEAR) / .07));
  if (reach !== raw) end.copy(root).addScaledVector(normalize(s.dir, 0, -1, 0), reach);
}

export function createPoser(model) {
  const bones = readRest(model);
  if (!bones) return null;
  const list = Object.values(bones);
  const upperNames = new Set(['spine', 'chest', 'head', 'upperarml', 'lowerarml', 'wristl', 'upperarmr', 'lowerarmr', 'wristr']);
  const hipsRest = new V(...REST.hips), hipsClip = new V(), hipsNext = new V();
  const grips = { r: makeGrip(), l: makeGrip() };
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
    grip.at.set(p[at], p[at + 1], p[at + 2]);
    s.aim.copy(grip.aim);
    s.palm.copy(grip.edge);
    if (left && p[P.twin] > .001) {
      grip.at.lerp(onHandle(p[P.twinAt]), p[P.twin]);
      s.aim.lerp(grips.r.aim, p[P.twin]);
      s.palm.lerp(grips.r.edge, p[P.twin]);
      normalize(s.aim, 0, 0, 1);
    }
    giveRoom(sign);
    s.pole.set(sign * p[P[left ? 'elbowL' : 'elbowR']], -.85, -.25);
    // แนวปลายแขนกับมือพึ่งกันเอง: เดาจากแนวหัวไหล่ถึงด้าม แล้ววนแบบหน่วงครึ่งหนึ่งจนนิ่ง
    s.fore.subVectors(grip.at, s.root);
    s.fore.x += sign * .10;
    s.fore.y += .06;
    normalize(s.fore, 0, -1, 0);
    for (let round = 0; round < 6; round++) {
      holdHandle(sign);
      s.end.copy(grip.at).addScaledVector(s.knuckle, -GRIP[0]).addScaledVector(s.offset, -GRIP[1]);
      easeReach(s.root, s.end);
      bendElbow(sign);
      s.dir.subVectors(s.end, s.mid).normalize();
      if (round < 5) normalize(s.fore.add(s.dir), 0, -1, 0);
      else s.fore.copy(s.dir);
    }
    easeWrist();
    // แขนที่เอื้อมไม่ถึงจุดจับจริงอยู่ตรงไหน มืออีกข้างต้องไปจับด้ามตรงนั้น
    grip.at.copy(s.end).addScaledVector(s.knuckle, GRIP[0]).addScaledVector(s.offset, GRIP[1]);
    s.from.copy(s.knuckle).multiplyScalar(sign);
    s.dir.crossVectors(s.from, s.offset);
    s.hand.setFromRotationMatrix(s.basis.makeBasis(s.from, s.offset, s.dir));
    // มุมของอาวุธในกำมือ คิดจากท่าเป้าหมาย จึงกำแน่นแม้กำลังผสมกับคลิป
    s.face.copy(grip.edge).addScaledVector(s.aim, -s.aim.dot(grip.edge)).normalize();
    s.dir.crossVectors(s.face, s.aim);
    s.fit.setFromRotationMatrix(s.basis.makeBasis(s.face, s.aim, s.dir));
    grip.turn.copy(s.hand).multiply(socket).invert().multiply(s.fit);
    const up = bones['upperarm' + side], low = bones['lowerarm' + side], wrist = bones['wrist' + side];
    s.dir.subVectors(s.mid, s.root).normalize();
    s.from.set(sign, 0, 0).applyQuaternion(s.chestQ);
    s.upper.setFromUnitVectors(s.from, s.dir).multiply(s.chestQ);
    s.from.set(sign, 0, 0).applyQuaternion(s.upper);
    s.dir.copy(s.fore);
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
  // มือชิดหัวไหล่ทำให้ศอกพับสุดและพลิกข้างในเฟรมเดียว จึงดันออกข้างลงล่างไปหน้า ยิ่งชิดยิ่งดันมาก
  function giveRoom(sign) {
    const near = clamp(1 - s.dir.subVectors(grips[sign > 0 ? 'l' : 'r'].at, s.root).length() / ARM_ROOM);
    if (near <= 0) return;
    s.dir.set(sign * .62, -.55, .56).applyQuaternion(s.chestQ);
    grips[sign > 0 ? 'l' : 'r'].at.addScaledVector(s.dir, ARM_ROOM * near * near * 1.6);
  }
  // จุดบนด้ามที่มือซ้ายไปจับ ถ้าไกลเกินแขนให้รูดเข้าหามือขวา ดีกว่าเหยียดจนแขนหลุดจากด้าม
  function onHandle(along) {
    s.other.subVectors(s.root, grips.r.at);
    const near = s.other.dot(grips.r.aim), off = s.other.lengthSq() - near * near;
    const span = Math.sqrt(Math.max(0, TWIN_REACH * TWIN_REACH - off));
    const t = clamp(along, near - span, near + span);
    return s.other.copy(grips.r.at).addScaledVector(grips.r.aim, along < 0 ? Math.min(t, -.12) : Math.max(t, .12));
  }
  // วางกำมือบนด้าม: นิ้วอยากไปทางเดียวกับปลายแขน แต่ด้ามขวางอยู่ จึงแบ่งมุมที่เหลือ
  // ให้ด้ามเอียงในกำมือส่วนหนึ่ง (เหมือนกำดาบเฉียงฝ่ามือตอนแทง) ข้อมือหักส่วนน้อย
  function holdHandle(sign) {
    const along = s.fore.dot(s.aim);
    s.knuckle.copy(s.fore).addScaledVector(s.aim, -along);
    // แขนกับด้ามเป็นแนวเดียวกันเมื่อไหร่ ทิศนิ้วจะหาไม่ได้ ใช้แนวคมช่วยตัดสินเพราะสันนิ้วเรียงตามคม
    s.knuckle.addScaledVector(s.palm, .45 * along * along);
    normalize(s.knuckle, 0, -s.aim.z, s.aim.y);
    s.offset.crossVectors(s.aim, s.knuckle).multiplyScalar(sign);
    s.fit.setFromUnitVectors(s.knuckle, s.fore);
    s.lower.identity().slerp(s.fit, HANDLE_TILT);
    s.knuckle.applyQuaternion(s.lower);
    s.offset.applyQuaternion(s.lower);
  }
  // เพดานข้อมือ: เกินแล้วให้ด้ามเอียงในกำมือแทน ทิศอาวุธไม่เปลี่ยนเพราะ grip.turn ชดเชยให้
  function easeWrist() {
    const bent = s.knuckle.angleTo(s.fore);
    if (bent <= WRIST_EASE) return;
    const keep = WRIST_EASE + (WRIST_MAX - WRIST_EASE) * (1 - Math.exp((WRIST_EASE - bent) / (WRIST_MAX - WRIST_EASE)));
    s.fit.setFromUnitVectors(s.knuckle, s.fore);
    s.lower.identity().slerp(s.fit, 1 - keep / bent);
    s.knuckle.applyQuaternion(s.lower);
    s.offset.applyQuaternion(s.lower);
  }
  // หาศอกในกรอบอก: หมุนทิศศอกตามแขนไปด้วยกัน จึงไม่มีมุมที่ศอกพลิกข้างกะทันหัน
  // แขนชี้หน้าศอกตกลง แขนห้อยศอกไปหลัง แขนชูศอกมาหน้า แขนทอดหลังศอกเชิดขึ้น
  function bendElbow(sign) {
    s.lower.copy(s.chestQ).invert();
    s.dir.subVectors(s.end, s.root).normalize().applyQuaternion(s.lower);
    s.from.set(sign * .15, -.35, .92).normalize();
    s.fit.setFromUnitVectors(s.from, s.dir);
    s.other.copy(s.pole).applyQuaternion(s.fit).applyQuaternion(s.chestQ);
    solveLimb(s.root, s.end, s.other, UPPER, FORE, s.mid);
  }

  function solveLeg(p, side) {
    const left = side === 'l', sign = left ? 1 : -1;
    const at = P[left ? 'lx' : 'rx'];
    s.root.set(sign * REST.hip[0], REST.hip[1], 0).applyQuaternion(s.hipsQ).add(s.hipsP);
    s.end.set(p[at], p[at + 1] + ANKLE + FLOOR, p[at + 2] - .019);
    const yaw = p[at + 4];
    s.pole.set(Math.sin(p[P.pyaw] * .5 + yaw * .7) + sign * p[P.knee], .05 + p[P.kneeUp], Math.cos(p[P.pyaw] * .5 + yaw * .7));
    solveLimb(s.root, s.end, s.pole, THIGH_LEN, SHIN_LEN, s.mid);
    const up = bones['upperleg' + side], low = bones['lowerleg' + side], foot = bones['foot' + side];
    // ใช้แกนพับเดียวกันทั้งต้นขาและหน้าแข้ง ถ้าหาแยกกันต้นขาจะพลิกเมื่อยกเข่าผ่านแนวเป้า
    s.from.crossVectors(s.pole, s.dir);
    normalize(s.from, 1, 0, 0);
    s.dir.subVectors(s.mid, s.root).normalize();
    limbFrame(s.upper, s.dir);
    s.dir.subVectors(s.end, s.mid).normalize();
    limbFrame(s.lower, s.dir);
    turn(s.foot, p[at + 3], yaw, 0);
    s.upper.multiply(up.world);
    s.lower.multiply(low.world);
    s.foot.multiply(foot.world);
    up.next.copy(s.hipsQ).multiply(bones.hips.world).invert().multiply(s.upper);
    low.next.copy(s.upper).invert().multiply(s.lower);
    foot.next.copy(s.lower).invert().multiply(s.foot);
  }
  function limbFrame(out, down) {
    s.face.copy(down).negate();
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
