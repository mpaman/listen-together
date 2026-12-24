import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { createPoser } from '../public/lounge-motion-pose.js';
import { SEAT_KINDS, seatPose } from '../public/lounge-motion-rest.js';

// โครงกระดูกเปล่ากางแขน มีเฉพาะชื่อและลำดับพ่อลูกที่ตัววางท่าต้องใช้
function skeleton() {
  const model = new T.Group();
  const add = (parent, name, x, y, z) => {
    const bone = new T.Object3D();
    bone.name = name;
    bone.position.set(x, y, z);
    parent.add(bone);
    return bone;
  };
  const hips = add(model, 'hips', 0, .406, 0);
  const chest = add(add(hips, 'spine', 0, .192, 0), 'chest', 0, .375, 0);
  add(chest, 'head', 0, .268, 0);
  for (const [side, sign] of [['l', 1], ['r', -1]]) {
    add(add(add(chest, 'upperarm' + side, sign * .212, .134, 0), 'lowerarm' + side, sign * .286, 0, 0), 'wrist' + side, sign * .309, 0, 0);
    add(add(add(hips, 'upperleg' + side, sign * .171, .113, 0), 'lowerleg' + side, 0, -.338, 0), 'foot' + side, 0, -.242, 0);
  }
  return model;
}
const at = (model, name) => model.getObjectByName(name).getWorldPosition(new T.Vector3());
function measure(kind, time) {
  const model = skeleton();
  createPoser(model).apply(seatPose(kind, time));
  model.updateWorldMatrix(true, true);
  return ['r', 'l'].map((side) => {
    const [shoulder, elbow, wrist] = ['upperarm', 'lowerarm', 'wrist'].map((n) => at(model, n + side));
    const fore = wrist.clone().sub(elbow);
    const hand = new T.Vector3(side === 'l' ? 1 : -1, 0, 0).applyQuaternion(model.getObjectByName('wrist' + side).getWorldQuaternion(new T.Quaternion()));
    return {
      elbow: 180 - T.MathUtils.radToDeg(elbow.clone().sub(shoulder).angleTo(fore)),
      wrist: T.MathUtils.radToDeg(hand.angleTo(fore)),
    };
  });
}

test('นั่งทุกแบบแล้วข้อมือไม่หัก ศอกไม่พับจนแขนดูขาด', () => {
  for (const kind of SEAT_KINDS) for (const time of [0, 2.1, 5]) for (const [i, arm] of measure(kind, time).entries()) {
    const label = `${kind} แขน${i ? 'ซ้าย' : 'ขวา'}`;
    assert.ok(arm.wrist < 50, `${label} ข้อมือพับ ${arm.wrist.toFixed(0)} องศา`);
    // เปลใช้มือหนุนท้ายทอย ศอกจึงพับมากกว่าท่าอื่นตามจริง
    assert.ok(arm.elbow > (kind === 'hammock' ? 40 : 85) && arm.elbow < 176, `${label} ศอก ${arm.elbow.toFixed(0)} องศา`);
  }
});
