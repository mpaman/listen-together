import test from 'node:test';
import assert from 'node:assert/strict';
import { createFlight, flyPose } from '../public/lounge-motion-flight.js';
import { idlePose } from '../public/lounge-motion-gait.js';
import { P } from '../public/lounge-motion-pose.js';
import { buildWardrobeWingRig } from '../public/lounge-wardrobe-wings.js';
import { featherTexel, FEATHERS } from '../public/lounge-wing-feather.js';
import { WARDROBE_WINGS, WINGS_FOR_ALL } from '../public/wing-options.js';
import { createWingPasses } from '../server/parkour.js';

const DT = 1 / 60;

const hingesOf = rig => rig.mount.children.slice(0, 2).flatMap(side => side.children.filter(o => o.isGroup));

test('ปีกดำมีคู่เดียว ปีกอื่นมีสี่ข้าง ทุกแบบค่าครบทุกเฟรมตั้งแต่ยืน ออกตัว พุ่ง จนลง', () => {
  for (const [id, sides] of [['seraph', 4], ['raven', 2], ['aurora', 4], ['phoenix', 4], ['lunaria', 4]]) {
    const rig = buildWardrobeWingRig(id), flight = createFlight(), hinges = hingesOf(rig);
    assert.equal(hinges.length, sides, id);
    let differ = 0;
    for (let i = 0; i < 420; i++) {
      const state = flight.step(DT, { fly: i > 20 && i < 360, speed: i > 180 ? 1.4 : 0, wing: id });
      rig.update(state.open, i * DT, { flight: state });
      for (const h of hinges) assert.ok([h.rotation.x, h.rotation.y, h.rotation.z, h.scale.x].every(Number.isFinite), id);
      differ = Math.max(differ, Math.abs(state.left.stroke - state.left2.stroke));
    }
    if (sides === 4) assert.ok(differ > .3, id + ' คู่ล่างต้องโบกตามหลังคู่บน');
    rig.dispose();
  }
});

test('ออกตัวห่อปีกแล้วหมุนครบหนึ่งรอบ จบที่มุมเดิม แม้ลงพื้นกลางทาง', () => {
  for (const landAt of [Infinity, .3]) {
    const flight = createFlight();
    let wrap = 0, spin = 0, last = 0;
    for (let t = 0; t < 2.5; t += DT) {
      const s = flight.step(DT, { fly: t < landAt, wing: 'seraph' });
      wrap = Math.max(wrap, s.wrap);
      spin = Math.max(spin, s.spin);
      const turn = Math.abs(s.spin - last) % (Math.PI * 2);
      assert.ok(Math.min(turn, Math.PI * 2 - turn) < .35, 'หมุนกระตุก');
      last = s.spin;
      assert.ok(flyPose(s, t).every(Number.isFinite));
    }
    assert.ok(wrap > .9 && spin > 6);
    assert.deepEqual([flight.state.spin, flight.state.wrap, flight.state.burst2], [0, 0, 0]);
  }
});

const run = (flight, seconds, options) => {
  const seen = { coil: 0, bloom: 1, burst2: 0, barrel: 0 };
  for (let t = 0; t < seconds; t += DT) {
    const s = flight.step(DT, options);
    for (const key of ['coil', 'burst2', 'barrel']) seen[key] = Math.max(seen[key], s[key]);
    seen.bloom = Math.min(seen.bloom, s.bloom);
    assert.ok(flyPose(s, t).every(Number.isFinite));
  }
  return seen;
};

test('ปีกดำหุบก่อนสะบัดกาง และควงสว่านครั้งเดียวต่อการพุ่งหนึ่งรอบ', () => {
  const flight = createFlight();
  const launch = run(flight, 1.5, { fly: true, wing: 'raven' });
  assert.ok(launch.coil > .9 && launch.burst2 > .9 && launch.barrel === 0);
  assert.ok(run(flight, 2.5, { fly: true, speed: 1.6, wing: 'raven' }).barrel > 6);
  assert.equal(run(flight, 3, { fly: true, speed: 1.6, wing: 'raven' }).barrel, 0, 'พุ่งต่อเนื่องไม่หมุนซ้ำ');
  run(flight, 2, { fly: true, wing: 'raven' });
  assert.ok(run(flight, 2.5, { fly: true, speed: 1.6, wing: 'raven' }).barrel > 6);
});

test('หงส์คลี่ปีกจากหุบจนกางสุดแล้วจบที่ค่าพัก', () => {
  const flight = createFlight();
  const seen = run(flight, 2.2, { fly: true, wing: 'aurora' });
  assert.ok(seen.bloom < .1 && seen.burst2 > .9);
  assert.deepEqual([flight.state.bloom, flight.state.burst2, flight.state.launch], [1, 0, null]);
});

test('ไม่มีปีกไม่มีท่าพิเศษ และถอดเปลี่ยนปีกกลางท่าไม่ค้าง', () => {
  const plain = run(createFlight(), 1.5, { fly: true, wing: null });
  assert.deepEqual(plain, { coil: 0, bloom: 1, burst2: 0, barrel: 0 });
  const flight = createFlight();
  run(flight, .15, { fly: true, wing: 'raven' });
  const s = flight.step(DT, { fly: true, wing: 'aurora' });
  assert.deepEqual([s.coil, s.bloom, s.burst2], [0, 1, 0]);
});

test('ลายขนทุกแบบมีแกน ขอบโปร่ง และค่าอยู่ในช่วง · ขนนางฟ้ามีลายจุดที่ปลาย', () => {
  for (const kind of FEATHERS) {
    assert.equal(featherTexel(0, .3, kind)[1], 1, kind);
    assert.equal(featherTexel(.99, .5, kind)[3], 0, kind);
    for (let v = .005; v < 1; v += .01) assert.ok(featherTexel(.1, v, kind).every(Number.isFinite), kind);
  }
  let spotted = 0;
  for (let u = -.6; u < .6; u += .05) for (let v = .84; v < .95; v += .01) spotted += featherTexel(u, v, 'angel')[2] > .5 ? 1 : 0;
  assert.ok(spotted > 10);
});

test('มีปีกให้เลือกห้าแบบ และค่าปีกเก่าที่ถูกเอาออกไม่ทำให้พัง', () => {
  assert.deepEqual(WARDROBE_WINGS.map(w => w.id), ['seraph', 'raven', 'aurora', 'phoenix', 'lunaria']);
  assert.equal(buildWardrobeWingRig('solar'), null);
});

test('ยืนเฉย ๆ มือห่างพ้นเสื้อทั้งสองข้างตลอดเวลา', () => {
  for (let t = 0; t < 40; t += .1) {
    const pose = idlePose(t);
    assert.ok(pose[P.Lx] > .40 && pose[P.Rx] < -.40, String(t));
  }
});

test('ช่วงเปิดให้ทุกคน สวมปีกได้โดยไม่ต้องผ่านด่าน', () => {
  assert.equal(createWingPasses('test').allowed({ data: {} }), WINGS_FOR_ALL);
});
