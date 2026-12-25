// วัดแขนทุกท่าถืออาวุธ: ข้อมือหัก บิด ศอกพับ ศอกจมลำตัว เอื้อมไม่ถึง และการสะบัดระหว่างเฟรม
// node tools/bodies/arm-check.mjs [อาชีพ...] [--all]
import * as T from 'three';
import { createRig } from '../../public/people-pack.js';
import { createPoser, P, ARM_REACH } from '../../public/lounge-motion-pose.js';
import { createBody } from '../../public/lounge-motion-body.js';

const DEG = 180 / Math.PI, V = T.Vector3, Q = T.Quaternion;
const args = process.argv.slice(2), all = args.includes('--all'), only = args.filter((a) => !a.startsWith('-'));
const PLAYS = { sword: ['slash', 'slice', 'chop', 'jab'], hammer: ['slam', 'spinslam'], staff: ['cast'], bow: ['shoot', 'chop'], dagger: ['jab', 'dslice', 'dchop'] };
const base = { speed: 0, lean: 0, air: null, kind: null, item: null, gesture: null, guard: false, sitK: 0, lieK: 0, groove: null, rest: null, local: { x: 0, z: 1 } };
const LIMIT = { bend: 62, twist: 95, elbow: 38, snap: 26 };

function measure(bones, side) {
  const g = (n) => bones[n + side], sign = side === 'l' ? 1 : -1, x = new V(sign, 0, 0);
  const wrist = g('wrist'), low = g('lowerarm'), up = g('upperarm');
  const h = x.clone().applyQuaternion(wrist.quaternion);
  const bend = Math.acos(T.MathUtils.clamp(h.dot(x), -1, 1)) * DEG;
  const roll = (q) => Math.abs(T.MathUtils.radToDeg(2 * Math.atan2(q.x, q.w)) % 360);
  const wrap = (a) => (a > 180 ? 360 - a : a);
  const fold = x.clone().applyQuaternion(low.quaternion);
  const elbow = 180 - Math.acos(T.MathUtils.clamp(fold.dot(x), -1, 1)) * DEG;
  const at = low.getWorldPosition(new V()), chest = bones.chest.worldToLocal(at.clone());
  const sink = chest.y < .2 && chest.y > -.55 ? .175 - Math.hypot(chest.x, chest.z * 1.25) : -1;
  return { bend, twist: Math.max(wrap(roll(wrist.quaternion)), wrap(roll(low.quaternion))), elbow, sink, at };
}
for (const kind of Object.keys(PLAYS)) {
  if (only.length && !only.includes(kind)) continue;
  const cases = [['idle', { }], ['walk', { speed: .75 }], ['run', { speed: 1.6 }], ['guard', { guard: true }], ['up', { air: .8 }], ['down', { air: -.8 }], ...PLAYS[kind].flatMap((p) => [[p, { play: p }], [`${p}+run`, { play: p, speed: 1.6 }]])];
  for (const [name, c] of cases) {
    const rig = createRig(), poser = createPoser(rig.root), body = createBody(), { play, ...state } = c;
    const worst = {}, dt = 1 / 60, dur = .9; let prev = null, line = [];
    const frame = (gesture, watch, mark) => {
      const pose = body.step(dt, { ...base, ...state, kind, gesture }); poser.apply(pose); rig.relax(); rig.root.updateMatrixWorld(true);
      if (!watch) { prev = null; return; }
      for (const side of ['r', 'l']) {
        const m = measure(rig.bones, side), was = prev?.[side];
        m.snap = was ? Math.min(180, m.at.distanceTo(was.at) / .30 * DEG) : 0;
        for (const [key, v] of [['bend', m.bend], ['twist', m.twist], ['elbow', -m.elbow], ['sink', m.sink * 100], ['snap', m.snap]]) {
          const id = side + key; if (!(id in worst) || v > worst[id].v) worst[id] = { v, mark };
        }
        (prev ??= {})[side] = m;
      }
    };
    for (let i = 0; i < 150; i++) frame(null, false);
    if (play) for (let t = 0; t < dur; t += dt) frame({ type: play, t, dur, hit: .42 }, true, (t / dur < .42 ? t / dur / .42 : 1 + (t / dur - .42) / .58).toFixed(2));
    else for (let i = 0; i < 70; i++) frame(null, true, (i * dt).toFixed(2));
    const bad = (id, v) => (id === 'bend' ? v > LIMIT.bend : id === 'twist' ? v > LIMIT.twist : id === 'elbow' ? -v < LIMIT.elbow : id === 'sink' ? v > 1 : v > LIMIT.snap);
    for (const side of ['r', 'l']) for (const id of ['bend', 'twist', 'elbow', 'sink', 'snap']) { const { v, mark } = worst[side + id]; if (all || bad(id, v)) line.push(`${side}.${id}=${Math.abs(v).toFixed(0)}@${mark}`); }
    console.log(kind.padEnd(7), name.padEnd(13), line.join('  ') || 'ผ่าน');
  }
}
