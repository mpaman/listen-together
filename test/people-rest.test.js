import test from 'node:test';
import assert from 'node:assert/strict';
import { MathUtils, Quaternion, Vector3 } from 'three';
import { createRig } from '../public/people-pack.js';
import { createPoser } from '../public/lounge-motion-pose.js';
import { createBody } from '../public/lounge-motion-body.js';
import { createRestMotion, seatGround, SEAT_KINDS } from '../public/lounge-motion-rest.js';

const BASE = { speed: 0, lean: 0, air: null, item: null, gesture: null, guard: false, groove: null, local: { x: 0, z: 1 } };
const LIMBS = ['upperarm', 'lowerarm', 'wrist', 'upperleg', 'lowerleg', 'foot'];
const step = 1 / 60;

// ดูทั้งทางเข้าและทางออก เพราะท่าปลายทางที่สวยยังพลิกได้กลางทาง
function transition(seat, weapon) {
  const rig = createRig(), body = createBody(.3), poser = createPoser(rig.root);
  const last = new Map();
  const move = createRestMotion();
  for (let i = -30; i < 150; i++) {
    const resting = i >= 0 && i < 75;
    const lying = seat === 'lie';
    const { sitK, lieK } = move(step, resting && !lying, resting && lying);
    const item = weapon === 'shield' ? { aim: [-.04, .99, .12], both: true } : null;
    const kind = item ? null : weapon;
    poser.apply(body.step(step, { ...BASE, seat, seated: resting && !lying, rest: seat === 'floor' ? 'sit' : null, sitK, lieK, kind, item, fullSkirt: true }));
    rig.root.position.y = seat === 'floor' ? -seatGround(seat) * sitK : 0;
    rig.root.updateMatrixWorld(true);
    for (const side of ['l', 'r']) checkSide(rig.bones, last, side, [seat, weapon, i, side].join(' '));
  }
}

function checkSide(bones, last, side, label) {
  for (const part of LIMBS) {
    const name = part + side;
    const q = bones[name].getWorldQuaternion(new Quaternion());
    if (last.has(name)) {
      const angle = MathUtils.radToDeg(q.angleTo(last.get(name)));
      assert.ok(angle < 35, `${label} ${name} พลิก ${angle.toFixed(1)} องศา`);
    }
    last.set(name, q);
  }
  const out = new Vector3(1, 0, 0);
  const bend = out.clone().applyQuaternion(bones['wrist' + side].quaternion).angleTo(out);
  assert.ok(MathUtils.radToDeg(bend) < 50, `${label} ข้อมือพับเกินไป`);
  const hand = bones['handslot' + side].getWorldPosition(new Vector3());
  if (last.has(side)) assert.ok(hand.distanceTo(last.get(side)) * .72 < .07, `${label} มือกระโดด`);
  last.set(side, hand);
}

test('สั่งลุกกลางทางแล้วกดนั่งกลับที่ 30, 60 และ 120 เฟรมต่อวินาที', () => {
  for (const fps of [30, 60, 120]) {
    const move = createRestMotion();
    const advance = (seconds, seated) => {
      let state;
      for (let i = 0; i < Math.round(fps * seconds); i++) state = move(1 / fps, seated, false);
      return state.sitK;
    };
    const before = advance(.2, true);
    assert.ok(advance(.1, false) < before);
    assert.ok(Math.abs(advance(.1, true) - before) < 1e-8);
    assert.equal(advance(.3, true), 1);
    assert.equal(advance(.5, false), 0);
  }
});

test('นั่ง ลุก และเอนนอนแล้วแขนขาไม่พลิกแม้กำลังเก็บอาวุธ', () => {
  for (const seat of [...SEAT_KINDS, 'lie']) {
    for (const weapon of [null, 'sword', 'dagger', 'bow', 'hammer', 'staff', 'shield']) transition(seat, weapon);
  }
});
