import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GLIDE, canOpenGlide, glideMove, glideVy } from '../public/lounge-glide.js';

test('canOpenGlide: ต่ำกว่าเกณฑ์/กำลังพุ่งขึ้นแรง = กางไม่ได้', () => {
  assert.equal(canOpenGlide(0.5, -2), false);
  assert.equal(canOpenGlide(GLIDE.minHeight, -2), true);
  assert.equal(canOpenGlide(5, 7), false);
  assert.equal(canOpenGlide(5, 0), true);
});

test('glideVy: ตกเร็วแล้วค่อยๆ ช้าลงเข้าหา fallSpeed ไม่หยุดกึก · ขาขึ้นไม่แตะ', () => {
  const g = 22;
  const dt = 0.016;
  assert.equal(glideVy(2, dt, g), 2 - g * dt); // ขาขึ้น: แรงโน้มถ่วงปกติ
  assert.equal(glideVy(-1, dt, g), -1 - g * dt);
  assert.equal(glideVy(-1.5, dt, g), -GLIDE.fallSpeed); // ข้ามเพดานในเฟรมเดียว = หยุดที่เพดาน ไม่ทะลุ
  const one = glideVy(-10, dt, g);
  assert.ok(one > -10 && one < -GLIDE.fallSpeed, `เฟรมเดียวยังไม่ถึงเป้า: ${one}`);
  let vy = -10;
  for (let i = 0; i < 120; i += 1) vy = glideVy(vy, dt, g); // 2 วิ
  assert.ok(Math.abs(vy + GLIDE.fallSpeed) < 0.1, `ร่อนนิ่งที่ ~${GLIDE.fallSpeed}: ${vy}`);
});

test('glideMove: กดเดิน = เร็วขึ้น · ไม่กด = ลอยไปทางที่หัน', () => {
  assert.deepEqual(glideMove({ dx: 1, dz: 0, want: 2 }, 0), { dx: 1, dz: 0, want: 2 * GLIDE.speedMul });
  const drift = glideMove({ dx: 0, dz: 0, want: 0 }, Math.PI / 2);
  assert.ok(Math.abs(drift.dx - 1) < 1e-9 && Math.abs(drift.dz) < 1e-9);
  assert.equal(drift.want, GLIDE.drift);
});
