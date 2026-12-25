import test from 'node:test';
import assert from 'node:assert/strict';
import { MathUtils, Vector3 } from 'three';
import { createRig } from '../public/people-pack.js';
import { createPoser } from '../public/lounge-motion-pose.js';
import { createBody } from '../public/lounge-motion-body.js';

const MOVES = {
  sword: ['slash', 'slice', 'chop', 'jab'], hammer: ['slam', 'spinslam'], staff: ['cast'],
  bow: ['shoot', 'chop'], dagger: ['jab', 'dslice', 'dchop'],
};
const REST = { speed: 0, lean: 0, air: null, item: null, gesture: null, guard: false, sitK: 0, lieK: 0, groove: null, rest: null, local: { x: 0, z: 1 } };
const STEP = 1 / 60, DUR = .9;

function eachFrame(kind, state, type, check) {
  const rig = createRig(), poser = createPoser(rig.root), body = createBody();
  const frame = (gesture) => {
    poser.apply(body.step(STEP, { ...REST, ...state, kind, gesture }));
    rig.root.updateMatrixWorld(true);
  };
  for (let i = 0; i < 90; i++) frame(null);
  for (let t = 0; t < DUR; t += STEP) {
    frame(type ? { type, t, dur: DUR, hit: .42 } : null);
    for (const side of ['r', 'l']) check(rig.bones, side, t);
  }
}
const at = (bones, name) => bones[name].getWorldPosition(new Vector3());

// Man ทักเรื่องแขนหักสองครั้ง (24 และ 25 ธ.ค. 2026) ภาพนิ่งบางมุมจับไม่ได้ จึงวัดทุกเฟรม
test('ถืออาวุธยืน เดิน วิ่ง กัน และตีทุกท่า ข้อมือไม่หักและศอกไม่พับสุด', () => {
  for (const [kind, moves] of Object.entries(MOVES)) {
    const cases = [[{}], [{ speed: .75 }], [{ speed: 1.6 }], [{ guard: true }], ...moves.flatMap((m) => [[{}, m], [{ speed: 1.6 }, m]])];
    for (const [state, move] of cases) eachFrame(kind, state, move, (bones, side, t) => {
      const label = `${kind} ${move ?? 'ถือ'} ${JSON.stringify(state)} ${side} ${t.toFixed(2)}`;
      const out = new Vector3(side === 'l' ? 1 : -1, 0, 0);
      const wrist = MathUtils.radToDeg(out.clone().applyQuaternion(bones['wrist' + side].quaternion).angleTo(out));
      assert.ok(wrist < 50, `${label} ข้อมือหัก ${wrist.toFixed(0)} องศา`);
      const elbow = at(bones, 'lowerarm' + side), up = at(bones, 'upperarm' + side).sub(elbow), fore = at(bones, 'wrist' + side).sub(elbow);
      const fold = MathUtils.radToDeg(up.angleTo(fore));
      assert.ok(fold > 38 && fold < 172, `${label} ศอก ${fold.toFixed(0)} องศา`);
    });
  }
});
