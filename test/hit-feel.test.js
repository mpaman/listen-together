// ความรู้สึกตอนตี: ใบฟันต้องไปทางเดียวกับดาบ และกล้องถูกดันไปทางเดียวกับแรง
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Euler, Vector3 } from 'three';
import { attackSpec, CHARGES, PLUNGES } from '../public/arena-rules.js';
import { createDagger } from '../public/vfx/dagger.js';
import { createSword } from '../public/vfx/sword.js';
import { createCameraPush, PUSH, pushSize } from '../public/camera-push.js';

// ปลายใบฟันตอนเริ่มและตอนจบ คิดแบบเดียวกับ shader ของแถบโค้ง (u = 0 อยู่ฝั่ง -x)
function sweep({ tilt = 0, flip }) {
  const end = (side) => new Vector3(side, 0, 0).applyEuler(new Euler(0, 0, tilt, 'YXZ'));
  return flip ? [end(1), end(-1)] : [end(-1), end(1)];
}
// เรียกโค้ดวาดจริงแล้วเก็บเฉพาะใบฟันที่มันสั่ง · งานที่ตั้งเวลาไว้ทำทันที
function crescents(create, act) {
  const list = [];
  const idle = () => new Proxy(() => idle(), { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : idle()) });
  const kit = new Proxy({}, { get: (_, k) => (k === 'crescent' ? (e, ry, o) => list.push(o) : () => idle()) });
  const core = new Proxy({ rand: (a = 0) => a, amount: () => 1, after: (sec, fn) => fn() }, { get: (o, k) => o[k] ?? (() => idle()) });
  act(create(core, kit), { pos: { x: 0, y: 0, z: 0 }, viewY: 0, ry: 0 });
  return list;
}
const melee = (kind, create, step) => crescents(create, (cls, e) => cls.attack(e, attackSpec(kind, step), 0));

test('ท่าที่อาวุธผ่าลง ใบแสงทุกใบเริ่มจากบนแล้วลงล่าง', () => {
  const swings = {
    'นักดาบ ฟันแรก': melee('sword', createSword, 0),
    'นักดาบ ปิดคอมโบ': melee('sword', createSword, 2),
    'นักดาบ ฟันดิ่ง': crescents(createSword, (cls, e) => cls.plungeLand(e, 0, { x: 0, z: 1 }, PLUNGES.sword)),
    'นักฆ่า ปิดคอมโบ': melee('dagger', createDagger, 2),
    'นักฆ่า ย่องแทง': crescents(createDagger, (cls, e) => cls.charge.backstab(e, CHARGES.backstab, 0)),
  };
  for (const [name, list] of Object.entries(swings)) {
    assert.ok(list.length, `${name} ไม่มีใบฟัน`);
    for (const o of list) {
      const [from, to] = sweep(o);
      assert.ok(from.y > 0.25 && to.y < -0.25, `${name} ใบแสงสวนทางอาวุธ (tilt ${o.tilt})`);
    }
  }
});
test('ท่าฟันกลับ ใบหลักไปทางเดียวกับอาวุธ: ดาบแนวราบ มีดซ้ายลากจากซ้ายบนลงขวา', () => {
  const [sword] = melee('sword', createSword, 1);
  let [from, to] = sweep(sword);
  assert.ok(from.x > 0 && to.x < 0 && Math.abs(from.y - to.y) < 0.2);
  const [dagger] = melee('dagger', createDagger, 1);
  [from, to] = sweep(dagger);
  assert.ok(from.x > 0 && to.x < 0 && from.y > to.y + 0.5);
});

// กล้องเกมก้มเท่านี้ (CAM_DIST = hypot(12, 8.5) ใน lounge.js) · 0 = เห็นแต่สันใบ, 1 = เห็นเต็มแผ่น
const PITCH = Math.atan2(8.5, 12);
const facing = (tilt, yaw) => {
  const face = new Vector3(0, 1, 0).applyEuler(new Euler(0, 0, tilt, 'YXZ'));
  return Math.abs(face.dot(new Vector3(Math.sin(yaw) * Math.cos(PITCH), Math.sin(PITCH), Math.cos(yaw) * Math.cos(PITCH))));
};
test('ตีปกติทุกจังหวะ มีใบฟันที่เห็นหน้าใบจากกล้องเกมทุกทิศ ไม่หันสันเข้ากล้องจนหาย', () => {
  // ปิดคอมโบของดาบตั้งชันโดยตั้งใจ มีประกายและรอยบนพื้นช่วยอ่าน จึงไม่นับ
  for (const [kind, create, step] of [['sword', createSword, 0], ['sword', createSword, 1], ['dagger', createDagger, 0], ['dagger', createDagger, 1], ['dagger', createDagger, 2]]) {
    const [main] = melee(kind, create, step);
    for (let deg = 0; deg < 360; deg += 5) assert.ok(facing(main.tilt, (deg * Math.PI) / 180) > 0.2, `${kind} ${step} หายจากกล้องที่ ${deg} องศา`);
  }
});

const play = (push, sec, fps) => {
  let far = 0;
  for (let i = 0; i < Math.round(sec * fps); i += 1) {
    push.update(1 / fps);
    far = Math.max(far, Math.hypot(push.offset.x, push.offset.z));
  }
  return far;
};
test('กล้องถูกดันไปทางแรง ไกลสุดเท่าที่ตั้ง แล้วกลับที่เดิม ไม่ว่าเฟรมเรตเท่าไหร่', () => {
  for (const fps of [30, 60, 120]) {
    const push = createCameraPush();
    push.hit(0, 2, PUSH.heavy);
    push.update(1 / fps);
    assert.ok(push.offset.z > 0 && push.offset.x === 0, 'ไปทางเดียวกับแรง');
    const far = play(push, 1, fps);
    assert.ok(far <= PUSH.heavy + 1e-9 && far > PUSH.heavy * 0.9, `${fps} fps ไกลสุด ${far}`);
    assert.ok(Math.abs(push.offset.z) < 1e-4, 'ต้องกลับที่เดิม');
  }
});
test('โดนรัว ๆ กล้องไม่ไหลเกินไม้ตาย และข้อมูลไม่มีทิศไม่ทำให้กล้องหาย', () => {
  const push = createCameraPush();
  for (let i = 0; i < 20; i += 1) {
    push.hit(1, 0, PUSH.heavy);
    assert.ok(play(push, 0.05, 60) < PUSH.ultimate * 2);
  }
  for (const bad of [[0, 0], [undefined, undefined], [NaN, 1]]) push.hit(...bad, PUSH.light);
  push.update(1 / 60);
  assert.ok(Number.isFinite(push.offset.x) && Number.isFinite(push.offset.z));
  push.clear();
  push.update(1 / 60);
  assert.deepEqual(push.offset, { x: 0, z: 0 });
});
test('น้ำหนักไล่จากบล็อก เบา หนัก ไปไม้ตาย', () => {
  const sizes = [{ blocked: true, ultimate: true }, {}, { heavy: true }, { heavy: true, ultimate: true }].map(pushSize);
  assert.deepEqual(sizes, [...sizes].sort((a, b) => a - b));
  assert.equal(new Set(sizes).size, 4);
});
