import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pushOutOfBlocks } from '../public/lounge-world.js';
import { BODY_RADIUS } from '../public/lounge-terrain.js';

// เดินชนของในลาน (ต้นไม้/ลำโพง/รั้ว) ต้องโดนดันออก ไม่ใช่ throw
// เคยทำ import BODY_RADIUS หาย → throw ทุกเฟรมที่ตัวติดของ เฟรมนั้นไม่วาด = จอกระตุก (11-29)
test('pushOutOfBlocks: ชนกล่อง → ดันออกให้ห่างผิวกล่องเท่ารัศมีตัว', () => {
  const box = { box: true, x: 0, z: 0, hx: 1, hz: 1 };
  const [x, z] = pushOutOfBlocks([box], 1.1, 0);
  assert.ok(Math.abs(x - (1 + BODY_RADIUS)) < 1e-9);
  assert.equal(z, 0);
});

test('pushOutOfBlocks: ชนเสากลม → ดันออกนอกรัศมีเสา + ตัว', () => {
  const [x, z] = pushOutOfBlocks([{ x: 0, z: 0, r: 0.5 }], 0.6, 0);
  assert.ok(Math.hypot(x, z) >= 0.5 + BODY_RADIUS - 1e-9);
});

test('pushOutOfBlocks: ไกลจากของ → ไม่ขยับ', () => {
  assert.deepEqual(pushOutOfBlocks([{ x: 0, z: 0, r: 0.5 }], 5, 5), [5, 5]);
});
