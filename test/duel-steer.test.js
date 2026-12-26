// การหมุนตัวและการเล็งตอนกดค้าง
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { angleGap, createSteer, FACE_TURN, turnToward } from '../public/duel-steer.js';

const DT = 1 / 60;
const near = (a, b, e = 0.02) => assert.ok(Math.abs(angleGap(a, b)) < e, `${a} ควรใกล้ ${b}`);

test('ล็อกเป้าแล้วหันกลับ: หมุนนุ่ม ไม่กระโดดเกิน 20 องศาต่อเฟรม แต่กลับหลังหันเสร็จใน 0.3 วิ', () => {
  for (const [from, to] of [[0, Math.PI], [0, -3.1], [2.9, -2.9], [1, -1.2]]) {
    let ry = from;
    let worst = 0;
    for (let i = 0; i < 18; i += 1) {
      const next = turnToward(ry, to, DT, FACE_TURN.rate, FACE_TURN.cap);
      worst = Math.max(worst, Math.abs(next - ry));
      ry = next;
    }
    assert.ok((worst * 180) / Math.PI < 20, `${from}→${to} กระโดด ${((worst * 180) / Math.PI).toFixed(0)} องศา`);
    near(ry, to, 0.05);
  }
  let hop = 0;
  hop = turnToward(hop, 3, 0.1, FACE_TURN.rate, FACE_TURN.cap); // เครื่องช้า 10 เฟรมต่อวินาที
  assert.ok(hop > 0 && hop <= 3, 'ห้ามหมุนเลยเป้า');
});

const lock = { ry: 0, d: 5 };
test('เริ่มที่ล็อก · มือสั่นนิดเดียวไม่หลุด · หันกล้องแล้วทิศเล็ง = กลางจอ · กลับไปล็อกได้', () => {
  const s = createSteer();
  s.begin(6);
  s.tick(lock, DT);
  s.push(5, 3, Math.PI);
  assert.equal(s.manual(), false);
  assert.deepEqual(s.aim(lock), { ry: 0 });
  for (const yaw of [Math.PI, Math.PI - 0.4, 0, -2]) {
    s.push(20, 0, yaw);
    assert.equal(s.manual(), true);
    near(s.aim(lock).ry, yaw + Math.PI);
    assert.equal(s.aim(lock).put, 5, 'หันซ้ายขวาอย่างเดียว ระยะต้องไม่เปลี่ยน');
  }
  s.auto();
  assert.deepEqual(s.aim(lock), { ry: 0 });
});
test('เลื่อนเมาส์ขึ้น = ไกล ลง = ใกล้ · ไม่เกินระยะท่า', () => {
  const s = createSteer();
  s.begin(6);
  s.tick({ ry: 0, d: 3 }, DT);
  s.push(0, -900, Math.PI);
  assert.equal(s.aim(lock).put, 6);
  s.push(0, 420, Math.PI);
  assert.ok(s.aim(lock).put >= 0.8 && s.aim(lock).put < 1.5);
});
test('ท่าที่เลือกได้แค่ทิศไม่ส่งจุดลง · ชี้ด้วยเคอร์เซอร์ต้องขยับก่อนถึงนับ', () => {
  const s = createSteer();
  s.begin(0);
  s.tick(lock, DT);
  s.point(3, 0, 100, 100);
  assert.equal(s.manual(), false);
  s.point(3, 0, 140, 100);
  assert.deepEqual(Object.keys(s.aim(lock)), ['ry', 'own']);
  near(s.aim(lock).ry, Math.PI / 2);
});
